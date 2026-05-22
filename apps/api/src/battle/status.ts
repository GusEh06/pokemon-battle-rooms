import type { BattleEvent, StatusType, TeamPokemon } from "../db/schemas";

export function applyStatus(target: TeamPokemon, status: StatusType): boolean {
  if (target.status) return false;
  if (status === "burn" && target.types.includes("fire")) return false;
  if ((status === "poison") && (target.types.includes("poison") || target.types.includes("steel"))) return false;
  target.status = { type: status, turnsLeft: 3 };
  return true;
}

// Returns whether the pokemon can act this turn and emits any tick event
export function preTurnStatus(p: TeamPokemon, playerId: string, events: BattleEvent[]): boolean {
  if (!p.status) return true;
  if (p.status.type === "sleep") {
    events.push({ kind: "message", text: `${p.displayName} is fast asleep.` });
    decrement(p, playerId, events);
    return false;
  }
  if (p.status.type === "freeze") {
    if (Math.random() < 0.2) {
      events.push({ kind: "message", text: `${p.displayName} thawed out!` });
      p.status = undefined;
      events.push({ kind: "status-cleared", playerId });
      return true;
    }
    events.push({ kind: "message", text: `${p.displayName} is frozen solid!` });
    decrement(p, playerId, events);
    return false;
  }
  if (p.status.type === "paralysis" && Math.random() < 0.25) {
    events.push({ kind: "message", text: `${p.displayName} is paralyzed! It can't move!` });
    return false;
  }
  return true;
}

export function postTurnStatus(p: TeamPokemon, playerId: string, events: BattleEvent[]): void {
  if (!p.status || p.fainted) return;
  if (p.status.type === "poison") {
    const dmg = Math.max(1, Math.floor(p.maxHp / 8));
    p.currentHp = Math.max(0, p.currentHp - dmg);
    events.push({ kind: "status-tick", playerId, status: "poison", amount: dmg, hpAfter: p.currentHp });
  }
  if (p.status.type === "burn") {
    const dmg = Math.max(1, Math.floor(p.maxHp / 16));
    p.currentHp = Math.max(0, p.currentHp - dmg);
    events.push({ kind: "status-tick", playerId, status: "burn", amount: dmg, hpAfter: p.currentHp });
  }
  if (p.currentHp === 0) {
    p.fainted = true;
    events.push({ kind: "faint", playerId });
    return;
  }
  decrement(p, playerId, events);
}

function decrement(p: TeamPokemon, playerId: string, events: BattleEvent[]) {
  if (!p.status) return;
  p.status.turnsLeft -= 1;
  if (p.status.turnsLeft <= 0) {
    p.status = undefined;
    events.push({ kind: "status-cleared", playerId });
  }
}

export function clearStatusOnSwitch(p: TeamPokemon) {
  p.status = undefined;
}
