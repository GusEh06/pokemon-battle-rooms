import type { ServerWebSocket } from "bun";
import { getDb } from "../db/client";
import type {
  DraftAction,
  DraftState,
  MoveDoc,
  PendingAction,
  PokemonDoc,
  RoomDoc,
  TeamPokemon,
  TypeDoc,
  UserDoc,
} from "../db/schemas";
import { resolveTurn, submitAction } from "../battle/engine";
import { setTypeCache } from "../battle/typeChart";
import { instantiatePokemon } from "../battle/instantiate";
import {
  TURN_MS,
  advanceTurn,
  bannedIds,
  getPlayerIds,
  isBanPhase,
  isPickPhase,
  pickedIds,
  pickedByPlayer,
  randomAvailable,
} from "../battle/draft";

type WsData = { code: string; playerId: string };

const sockets = new Map<string, Set<ServerWebSocket<WsData>>>(); // code -> sockets
const draftTimers = new Map<string, ReturnType<typeof setTimeout>>(); // code -> auto-action timer

function addSocket(code: string, ws: ServerWebSocket<WsData>) {
  let set = sockets.get(code);
  if (!set) {
    set = new Set();
    sockets.set(code, set);
  }
  set.add(ws);
}

function removeSocket(code: string, ws: ServerWebSocket<WsData>) {
  const set = sockets.get(code);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) sockets.delete(code);
}

function send(ws: ServerWebSocket<WsData>, msg: any) {
  try {
    ws.send(JSON.stringify(msg));
  } catch {}
}

function broadcast(code: string, msg: any) {
  const set = sockets.get(code);
  if (!set) return;
  const payload = JSON.stringify(msg);
  for (const ws of set) {
    try {
      ws.send(payload);
    } catch {}
  }
}

export function broadcastRoomState(room: RoomDoc) {
  broadcast(room.code, { type: "room:state", room: sanitizeRoom(room) });
}

function sanitizeRoom(room: RoomDoc) {
  return {
    code: room.code,
    status: room.status,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      ready: p.ready,
      connected: p.connected,
      activeIndex: p.activeIndex,
      team: p.team,
    })),
    draft: room.draft || null,
    battle: room.battle
      ? {
          turn: room.battle.turn,
          finished: room.battle.finished,
          winnerId: room.battle.winnerId,
          log: room.battle.log.slice(-30),
          waitingFor: room.players
            .filter((p) => !room.battle!.pendingActions.find((a) => a.playerId === p.id))
            .map((p) => p.id),
        }
      : null,
    winnerId: room.winnerId,
  };
}

async function loadTypeChartOnce() {
  const db = await getDb();
  const types = await db.collection<TypeDoc>("types").find({}).toArray();
  setTypeCache(types);
}
let typesLoaded: Promise<void> | null = null;

// ---------- Draft helpers ----------

function clearDraftTimer(code: string) {
  const t = draftTimers.get(code);
  if (t) {
    clearTimeout(t);
    draftTimers.delete(code);
  }
}

function scheduleDraftTimer(code: string, deadline: number) {
  clearDraftTimer(code);
  const ms = Math.max(0, deadline - Date.now());
  const t = setTimeout(() => onTurnTimeout(code), ms);
  draftTimers.set(code, t);
}

async function getPokemonPool(): Promise<number[]> {
  const db = await getDb();
  const docs = await db
    .collection<PokemonDoc>("pokemon")
    .find({}, { projection: { pokedexId: 1 } })
    .toArray();
  return docs.map((d) => d.pokedexId);
}

async function startCoinFlip(room: RoomDoc) {
  const db = await getDb();
  // Server-authoritative random
  const firstIdx = Math.random() < 0.5 ? 0 : 1;
  const firstPlayerId = room.players[firstIdx].id;
  const coinFlipResult = firstIdx === 0 ? "red" : "master"; // P1 wins = red, P2 wins = master

  room.status = "coin_flip";
  await db
    .collection<RoomDoc>("rooms")
    .updateOne({ code: room.code }, { $set: { status: "coin_flip" } });

  broadcast(room.code, {
    type: "coin:flip",
    firstPlayerId,
    result: coinFlipResult,
  });

  // After 4s animation, start the draft
  setTimeout(() => startDraft(room.code, firstPlayerId, coinFlipResult).catch(() => {}), 4000);
}

async function startDraft(code: string, firstPlayerId: string, coinFlipResult: "red" | "master") {
  const db = await getDb();
  const room = await db.collection<RoomDoc>("rooms").findOne({ code });
  if (!room) return;

  const deadline = Date.now() + TURN_MS;
  const draft: DraftState = {
    firstPlayerId,
    coinFlipResult,
    phase: "ban1",
    currentPlayerId: firstPlayerId,
    turnDeadline: deadline,
    turnDurationMs: TURN_MS,
    actions: [],
  };

  await db
    .collection<RoomDoc>("rooms")
    .updateOne({ code }, { $set: { status: "drafting", draft } });

  const updated = await db.collection<RoomDoc>("rooms").findOne({ code });
  if (updated) {
    broadcast(code, { type: "draft:start", room: sanitizeRoom(updated) });
    broadcastRoomState(updated);
  }
  scheduleDraftTimer(code, deadline);
}

async function onTurnTimeout(code: string) {
  const db = await getDb();
  const room = await db.collection<RoomDoc>("rooms").findOne({ code });
  if (!room || !room.draft || room.status !== "drafting") return;
  if (room.draft.phase === "complete") return;

  const pool = await getPokemonPool();
  const excluded = new Set<number>([...bannedIds(room.draft), ...pickedIds(room.draft)]);
  const randomId = randomAvailable(pool, excluded);
  if (randomId == null) return;

  await applyDraftAction(room, room.draft.currentPlayerId, {
    kind: isBanPhase(room.draft.phase) ? "ban" : "pick",
    pokedexId: randomId,
    auto: true,
    shiny: false,
    mega: false,
  });
}

async function applyDraftAction(
  room: RoomDoc,
  playerId: string,
  payload: { kind: "ban" | "pick"; pokedexId: number; auto: boolean; shiny: boolean; mega: boolean }
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!room.draft) return { ok: false, error: "no draft" };
  if (room.draft.phase === "complete") return { ok: false, error: "draft complete" };
  if (room.draft.currentPlayerId !== playerId) return { ok: false, error: "not your turn" };

  const expected = isBanPhase(room.draft.phase) ? "ban" : "pick";
  if (payload.kind !== expected) return { ok: false, error: `wrong action: expected ${expected}` };

  const excluded = new Set<number>([...bannedIds(room.draft), ...pickedIds(room.draft)]);
  if (excluded.has(payload.pokedexId)) return { ok: false, error: "pokemon unavailable" };

  // Validate shiny/mega ownership for picks
  let shiny = false;
  let mega = false;
  if (payload.kind === "pick") {
    const db = await getDb();
    const user = await db.collection<UserDoc>("users").findOne({ clerkUserId: playerId });
    const ownsShiny = user?.shinysOwned?.includes(payload.pokedexId) ?? false;
    const ownsMega = user?.megasOwned?.includes(payload.pokedexId) ?? false;
    shiny = payload.shiny && ownsShiny;
    mega = payload.mega && ownsMega;
  }

  const action: DraftAction =
    payload.kind === "ban"
      ? { kind: "ban", playerId, pokedexId: payload.pokedexId, auto: payload.auto, at: new Date() }
      : { kind: "pick", playerId, pokedexId: payload.pokedexId, shiny, mega, auto: payload.auto, at: new Date() };

  room.draft.actions.push(action);

  const ids = getPlayerIds(room);
  const next = advanceTurn(room.draft, ids);
  room.draft.phase = next.phase;
  room.draft.currentPlayerId = next.currentPlayerId;
  room.draft.turnDeadline = next.phase === "complete" ? 0 : Date.now() + TURN_MS;

  const db = await getDb();

  if (next.phase === "complete") {
    clearDraftTimer(room.code);
    await materializeTeamsAndStartBattle(room);
    return { ok: true };
  }

  await db
    .collection<RoomDoc>("rooms")
    .updateOne({ code: room.code }, { $set: { draft: room.draft } });

  scheduleDraftTimer(room.code, room.draft.turnDeadline);

  broadcast(room.code, {
    type: "draft:action",
    action,
    draft: room.draft,
  });
  return { ok: true };
}

async function materializeTeamsAndStartBattle(room: RoomDoc) {
  if (!room.draft) return;
  const db = await getDb();

  const allPicks = [
    ...pickedByPlayer(room.draft, room.players[0].id),
    ...pickedByPlayer(room.draft, room.players[1].id),
  ];
  const allIds = Array.from(new Set(allPicks.map((p) => p.pokedexId)));

  const docs = await db
    .collection<PokemonDoc>("pokemon")
    .find({ pokedexId: { $in: allIds } })
    .toArray();
  const allMoveIds = Array.from(new Set(docs.flatMap((d) => d.moveIds)));
  const moveDocs = await db.collection<MoveDoc>("moves").find({ moveId: { $in: allMoveIds } }).toArray();
  const moveMap = new Map(moveDocs.map((m) => [m.moveId, m]));

  for (const player of room.players) {
    const picks = pickedByPlayer(room.draft, player.id);
    const team: TeamPokemon[] = [];
    for (const pick of picks) {
      const d = docs.find((x) => x.pokedexId === pick.pokedexId);
      if (!d) continue;
      const moves = d.moveIds.map((mid) => moveMap.get(mid)).filter(Boolean) as MoveDoc[];
      team.push(
        instantiatePokemon(d, moves, 50, {
          shiny: pick.shiny,
          megaUnlocked: pick.mega && !!d.megaEvolution,
        })
      );
    }
    player.team = team;
    player.activeIndex = 0;
    player.megaUsed = false;
  }

  room.status = "battling";
  room.battle = {
    turn: 0,
    pendingActions: [],
    log: [`Battle started! ${room.players[0].name} vs ${room.players[1].name}`],
    events: [],
    finished: false,
  };

  await db
    .collection<RoomDoc>("rooms")
    .updateOne(
      { code: room.code },
      { $set: { status: "battling", draft: room.draft, players: room.players, battle: room.battle } }
    );

  const fresh = await db.collection<RoomDoc>("rooms").findOne({ code: room.code });
  if (fresh) {
    broadcast(room.code, { type: "draft:complete", room: sanitizeRoom(fresh) });
    broadcast(room.code, { type: "battle:start", room: sanitizeRoom(fresh) });
  }
}

// ---------- Hub ----------

export const hub = {
  async onOpen(ws: ServerWebSocket<WsData>) {
    if (!typesLoaded) typesLoaded = loadTypeChartOnce();
    await typesLoaded;
    addSocket(ws.data.code, ws);
    const db = await getDb();
    await db.collection<RoomDoc>("rooms").updateOne(
      { code: ws.data.code, "players.id": ws.data.playerId },
      { $set: { "players.$.connected": true } }
    );
    const room = await db.collection<RoomDoc>("rooms").findOne({ code: ws.data.code });
    if (room) broadcastRoomState(room);
  },

  async onClose(ws: ServerWebSocket<WsData>) {
    removeSocket(ws.data.code, ws);
    const db = await getDb();
    await db.collection<RoomDoc>("rooms").updateOne(
      { code: ws.data.code, "players.id": ws.data.playerId },
      { $set: { "players.$.connected": false } }
    );
    const room = await db.collection<RoomDoc>("rooms").findOne({ code: ws.data.code });
    if (room) broadcastRoomState(room);
  },

  async onMessage(ws: ServerWebSocket<WsData>, raw: string) {
    let msg: any;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg.type === "ping") return send(ws, { type: "pong" });

    // Draft messages
    if (msg.type === "draft:ban" || msg.type === "draft:pick") {
      const db = await getDb();
      const room = await db.collection<RoomDoc>("rooms").findOne({ code: ws.data.code });
      if (!room) return;
      const res = await applyDraftAction(room, ws.data.playerId, {
        kind: msg.type === "draft:ban" ? "ban" : "pick",
        pokedexId: msg.pokedexId,
        auto: false,
        shiny: !!msg.shiny,
        mega: !!msg.mega,
      });
      if (!res.ok) send(ws, { type: "error", error: res.error });
      return;
    }

    if (msg.type === "action") {
      const db = await getDb();
      const room = await db.collection<RoomDoc>("rooms").findOne({ code: ws.data.code });
      if (!room || !room.battle) return;

      const action: PendingAction =
        msg.action.kind === "move"
          ? { kind: "move", playerId: ws.data.playerId, moveIndex: msg.action.moveIndex, mega: !!msg.action.mega }
          : msg.action.kind === "switch"
          ? { kind: "switch", playerId: ws.data.playerId, teamIndex: msg.action.teamIndex }
          : { kind: "run", playerId: ws.data.playerId };

      const result = submitAction(room, action);
      if (!result.ok) return send(ws, { type: "error", error: result.error });

      // If both ready, resolve
      if (room.battle.pendingActions.length === 2) {
        const events = resolveTurn(room);
        await db
          .collection<RoomDoc>("rooms")
          .updateOne(
            { code: room.code },
            { $set: { players: room.players, battle: room.battle, status: room.battle.finished ? "finished" : "battling", winnerId: room.battle.winnerId } }
          );
        broadcast(room.code, { type: "turn:resolved", events, room: sanitizeRoom(room) });
        if (room.battle.finished) {
          broadcast(room.code, { type: "battle:end", winnerId: room.battle.winnerId });
        }
      } else {
        await db
          .collection<RoomDoc>("rooms")
          .updateOne({ code: room.code }, { $set: { battle: room.battle } });
        broadcastRoomState(room);
      }
    }
  },

  // Called by /ready route when both players are ready in lobby
  async startCoinFlipForRoom(code: string) {
    const db = await getDb();
    const room = await db.collection<RoomDoc>("rooms").findOne({ code });
    if (!room) return;
    await startCoinFlip(room);
  },
};
