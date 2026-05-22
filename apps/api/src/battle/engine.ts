import type {
  BattleEvent,
  MegaEvolutionData,
  PendingAction,
  PlayerSlot,
  RoomDoc,
  StatBlock,
  TeamPokemon,
} from "../db/schemas";
import { calcDamage } from "./damage";
import { buildStats } from "./stats";
import { applyStatus, clearStatusOnSwitch, postTurnStatus, preTurnStatus } from "./status";

const LEVEL = 50;

export function isReadyToResolve(room: RoomDoc): boolean {
  if (!room.battle) return false;
  return room.battle.pendingActions.length === 2;
}

export function submitAction(room: RoomDoc, action: PendingAction): { ok: boolean; error?: string } {
  if (!room.battle || room.battle.finished) return { ok: false, error: "battle not active" };
  const player = room.players.find((p) => p.id === action.playerId);
  if (!player) return { ok: false, error: "player not in room" };
  if (room.battle.pendingActions.find((a) => a.playerId === action.playerId))
    return { ok: false, error: "action already submitted" };

  const active = player.team[player.activeIndex];
  if (!active || active.fainted) {
    if (action.kind !== "switch") return { ok: false, error: "must switch fainted pokemon" };
  }

  if (action.kind === "move") {
    const m = active.moves[action.moveIndex];
    if (!m) return { ok: false, error: "invalid move" };
    if (m.ppCurrent <= 0) return { ok: false, error: "no PP left" };
    // Validate mega request
    if (action.mega) {
      if (!active.megaUnlocked) return { ok: false, error: "mega not unlocked" };
      if (active.megaEvolved) return { ok: false, error: "already mega evolved" };
      if (player.megaUsed) return { ok: false, error: "mega already used this battle" };
    }
  }
  if (action.kind === "switch") {
    const target = player.team[action.teamIndex];
    if (!target || target.fainted || action.teamIndex === player.activeIndex)
      return { ok: false, error: "invalid switch target" };
  }

  room.battle.pendingActions.push(action);
  return { ok: true };
}

export function resolveTurn(room: RoomDoc): BattleEvent[] {
  if (!room.battle) return [];
  const battle = room.battle;
  battle.events = [];
  battle.turn += 1;
  battle.events.push({ kind: "turn-start", turn: battle.turn });

  const order = orderActions(room, battle.pendingActions);

  for (const act of order) {
    if (battle.finished) break;
    const player = room.players.find((p) => p.id === act.playerId)!;
    const opponent = room.players.find((p) => p.id !== act.playerId)!;

    if (act.kind === "switch") {
      doSwitch(player, act.teamIndex, battle.events);
      continue;
    }
    if (act.kind === "run") {
      battle.finished = true;
      battle.winnerId = opponent.id;
      battle.events.push({ kind: "message", text: `${player.name} ran away!` });
      continue;
    }
    if (act.kind === "move") {
      // Mega evolve BEFORE executing the move (like the real games)
      if (act.mega) {
        doMegaEvolve(player, battle.events);
      }
      doMove(player, opponent, act.moveIndex, battle.events);
    }
  }

  // Post-turn status ticks (only if not finished)
  if (!battle.finished) {
    for (const player of room.players) {
      const active = player.team[player.activeIndex];
      if (active && !active.fainted) postTurnStatus(active, player.id, battle.events);
    }
  }

  // Check victory
  for (const player of room.players) {
    if (player.team.every((p) => p.fainted)) {
      const opp = room.players.find((p) => p.id !== player.id)!;
      battle.finished = true;
      battle.winnerId = opp.id;
      battle.events.push({ kind: "message", text: `${player.name} is out of usable Pokémon!` });
    }
  }

  battle.pendingActions = [];

  // Persist log
  for (const e of battle.events) {
    if (e.kind === "message") battle.log.push(e.text);
  }

  return battle.events;
}

function doMegaEvolve(player: PlayerSlot, events: BattleEvent[]) {
  const active = player.team[player.activeIndex];
  if (!active || !active.megaUnlocked || active.megaEvolved || player.megaUsed) return;
  if (!active.megaData) return;

  const mega: MegaEvolutionData = active.megaData;

  // Apply mega stats (recalculate with mega base stats, keep same HP ratio)
  const hpRatio = active.currentHp / active.maxHp;
  const { stats, maxHp } = buildStats(mega.baseStats, active.ivs, active.level);
  active.stats = stats;
  active.maxHp = maxHp;
  active.currentHp = Math.max(1, Math.round(maxHp * hpRatio));

  // Change types
  active.types = mega.types;

  // Update sprites to mega form
  if (active.shiny) {
    active.sprites = {
      ...active.sprites,
      frontAnimated: mega.sprites.frontShiny || mega.sprites.front,
      backAnimated: mega.sprites.backShiny || mega.sprites.back,
      frontStatic: mega.sprites.frontShiny || mega.sprites.front,
    };
  } else {
    active.sprites = {
      ...active.sprites,
      frontAnimated: mega.sprites.front,
      backAnimated: mega.sprites.back,
      frontStatic: mega.sprites.front,
    };
  }

  active.megaEvolved = true;
  player.megaUsed = true;

  events.push({
    kind: "mega-evolve",
    playerId: player.id,
    pokemonName: active.displayName,
    megaName: mega.displayName,
  });
  events.push({
    kind: "message",
    text: `${active.displayName} has Mega Evolved into ${mega.displayName}!`,
  });
}

function orderActions(room: RoomDoc, actions: PendingAction[]): PendingAction[] {
  return [...actions].sort((a, b) => {
    const pa = priorityOf(room, a);
    const pb = priorityOf(room, b);
    if (pa !== pb) return pb - pa;
    const sa = speedOf(room, a);
    const sb = speedOf(room, b);
    if (sa !== sb) return sb - sa;
    return Math.random() - 0.5;
  });
}

function priorityOf(room: RoomDoc, a: PendingAction): number {
  if (a.kind === "switch") return 6;
  if (a.kind === "run") return 7;
  const player = room.players.find((p) => p.id === a.playerId)!;
  const active = player.team[player.activeIndex];
  if (a.kind === "move") return active.moves[a.moveIndex]?.priority ?? 0;
  return 0;
}

function speedOf(room: RoomDoc, a: PendingAction): number {
  const player = room.players.find((p) => p.id === a.playerId)!;
  const active = player.team[player.activeIndex];
  // After mega evolve, the speed stat was updated in-place already
  return active ? active.stats.spe : 0;
}

function doSwitch(player: PlayerSlot, teamIndex: number, events: BattleEvent[]) {
  const current = player.team[player.activeIndex];
  if (current) clearStatusOnSwitch(current);
  player.activeIndex = teamIndex;
  const next = player.team[teamIndex];
  events.push({ kind: "switch", playerId: player.id, teamIndex });
  events.push({ kind: "message", text: `Go! ${next.displayName}!` });
}

function doMove(attacker: PlayerSlot, defender: PlayerSlot, moveIndex: number, events: BattleEvent[]) {
  const a = attacker.team[attacker.activeIndex];
  const d = defender.team[defender.activeIndex];
  if (!a || !d || a.fainted) return;

  if (!preTurnStatus(a, attacker.id, events)) return;

  const move = a.moves[moveIndex];
  if (!move || move.ppCurrent <= 0) return;
  move.ppCurrent -= 1;

  events.push({ kind: "use-move", playerId: attacker.id, moveName: move.displayName });
  events.push({ kind: "message", text: `${a.displayName} used ${move.displayName}!` });

  const result = calcDamage(a, d, move, LEVEL);
  if (!result.hit) {
    events.push({ kind: "miss", playerId: attacker.id });
    events.push({ kind: "message", text: `${a.displayName}'s attack missed!` });
    return;
  }

  if (result.damage > 0) {
    d.currentHp = Math.max(0, d.currentHp - result.damage);
    events.push({
      kind: "damage",
      playerId: defender.id,
      amount: result.damage,
      hpAfter: d.currentHp,
      effectiveness: result.effectiveness,
      critical: result.critical,
    });
    if (result.critical) events.push({ kind: "message", text: "A critical hit!" });
    if (result.effectiveness > 1) events.push({ kind: "message", text: "It's super effective!" });
    else if (result.effectiveness > 0 && result.effectiveness < 1)
      events.push({ kind: "message", text: "It's not very effective..." });
    else if (result.effectiveness === 0)
      events.push({ kind: "message", text: `It doesn't affect ${d.displayName}...` });

    if (d.currentHp === 0) {
      d.fainted = true;
      events.push({ kind: "faint", playerId: defender.id });
      events.push({ kind: "message", text: `${d.displayName} fainted!` });
      return;
    }
  }

  // Apply secondary effect
  const eff = move.effect;
  if (eff.kind === "status") {
    const roll = Math.random() * 100;
    if (roll < eff.chance) {
      const ok = applyStatus(d, eff.statusType);
      if (ok) {
        events.push({ kind: "status-applied", playerId: defender.id, status: eff.statusType });
        events.push({ kind: "message", text: `${d.displayName} was afflicted with ${eff.statusType}!` });
      }
    }
  }
}
