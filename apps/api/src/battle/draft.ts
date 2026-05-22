import type { DraftPhase, DraftState, RoomDoc } from "../db/schemas";

export const TURN_MS = 35_000;

// Each phase has 6 actions, alternating starting with firstPlayerId.
// 4 phases × 6 = 24 total actions. Picks per phase per player = 3.
const ACTIONS_PER_PHASE = 6;
const PHASE_ORDER: DraftPhase[] = ["ban1", "pick1", "ban2", "pick2", "complete"];

export function isBanPhase(p: DraftPhase) {
  return p === "ban1" || p === "ban2";
}
export function isPickPhase(p: DraftPhase) {
  return p === "pick1" || p === "pick2";
}

export function actionsInCurrentPhase(draft: DraftState): number {
  const phaseKind = isBanPhase(draft.phase) ? "ban" : isPickPhase(draft.phase) ? "pick" : null;
  if (!phaseKind) return 0;
  // Count only actions from the current phase block (last block of this kind)
  // Strategy: total actions so far - sum of finished phases' 6 each
  const phaseIdx = PHASE_ORDER.indexOf(draft.phase);
  const finishedActions = phaseIdx * ACTIONS_PER_PHASE;
  return draft.actions.length - finishedActions;
}

// Returns the playerId whose turn it is given action index within phase.
// First player of phase = firstPlayerId for picks, but bans alternate from firstPlayerId too.
// Pattern: P1, P2, P1, P2, P1, P2 (firstPlayerId always acts first in every phase).
export function whoseTurnInPhase(draft: DraftState, playerIds: [string, string], indexInPhase: number): string {
  const first = draft.firstPlayerId;
  const second = playerIds.find((p) => p !== first)!;
  return indexInPhase % 2 === 0 ? first : second;
}

export function bannedIds(draft: DraftState): number[] {
  return draft.actions.filter((a) => a.kind === "ban").map((a) => a.pokedexId);
}

export function pickedIds(draft: DraftState): number[] {
  return draft.actions.filter((a) => a.kind === "pick").map((a) => a.pokedexId);
}

export function pickedByPlayer(draft: DraftState, playerId: string): { pokedexId: number; shiny: boolean; mega: boolean }[] {
  return draft.actions
    .filter((a) => a.kind === "pick" && a.playerId === playerId)
    .map((a) => ({ pokedexId: a.pokedexId, shiny: (a as any).shiny, mega: (a as any).mega }));
}

// Determine next phase + currentPlayerId after recording an action.
// Returns updated phase/currentPlayer. Does NOT update deadline (caller does).
export function advanceTurn(draft: DraftState, playerIds: [string, string]): { phase: DraftPhase; currentPlayerId: string; phaseChanged: boolean } {
  const actionsInPhase = actionsInCurrentPhase(draft);
  if (actionsInPhase >= ACTIONS_PER_PHASE) {
    const nextIdx = PHASE_ORDER.indexOf(draft.phase) + 1;
    const nextPhase = PHASE_ORDER[nextIdx] || "complete";
    if (nextPhase === "complete") {
      return { phase: "complete", currentPlayerId: "", phaseChanged: true };
    }
    return {
      phase: nextPhase,
      currentPlayerId: draft.firstPlayerId,
      phaseChanged: true,
    };
  }
  return {
    phase: draft.phase,
    currentPlayerId: whoseTurnInPhase(draft, playerIds, actionsInPhase),
    phaseChanged: false,
  };
}

// Pick a random pokedexId from `pool` excluding `excluded`. Returns null if none.
export function randomAvailable(pool: number[], excluded: Set<number>): number | null {
  const avail = pool.filter((id) => !excluded.has(id));
  if (avail.length === 0) return null;
  return avail[Math.floor(Math.random() * avail.length)];
}

export function getPlayerIds(room: RoomDoc): [string, string] {
  return [room.players[0].id, room.players[1].id];
}
