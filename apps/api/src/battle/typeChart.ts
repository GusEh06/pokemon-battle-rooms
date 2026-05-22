import type { TypeDoc } from "../db/schemas";

let CACHE: Map<string, TypeDoc> | null = null;

export function setTypeCache(types: TypeDoc[]) {
  CACHE = new Map(types.map((t) => [t.name, t]));
}

export function effectiveness(moveType: string, defenderTypes: string[]): number {
  if (!CACHE) return 1;
  let mult = 1;
  for (const dt of defenderTypes) {
    const t = CACHE.get(moveType);
    if (!t) continue;
    if (t.noDamageTo.includes(dt)) return 0;
    if (t.doubleDamageTo.includes(dt)) mult *= 2;
    else if (t.halfDamageTo.includes(dt)) mult *= 0.5;
  }
  return mult;
}
