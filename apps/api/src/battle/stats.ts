import type { StatBlock, TeamPokemon } from "../db/schemas";

export function calcHp(baseHp: number, ivHp: number, level: number): number {
  return Math.floor(((2 * baseHp + ivHp) * level) / 100) + level + 10;
}

export function calcStat(base: number, iv: number, level: number): number {
  return Math.floor(((2 * base + iv) * level) / 100) + 5;
}

export function buildStats(base: StatBlock, ivs: StatBlock, level: number): { stats: StatBlock; maxHp: number } {
  const maxHp = calcHp(base.hp, ivs.hp, level);
  const stats: StatBlock = {
    hp: maxHp,
    atk: calcStat(base.atk, ivs.atk, level),
    def: calcStat(base.def, ivs.def, level),
    spAtk: calcStat(base.spAtk, ivs.spAtk, level),
    spDef: calcStat(base.spDef, ivs.spDef, level),
    spe: calcStat(base.spe, ivs.spe, level),
  };
  return { stats, maxHp };
}

export function defaultIvs(): StatBlock {
  return { hp: 24, atk: 24, def: 24, spAtk: 24, spDef: 24, spe: 24 };
}

export function effectiveSpeed(p: TeamPokemon): number {
  let s = p.stats.spe;
  if (p.status?.type === "paralysis") s = Math.floor(s / 2);
  return s;
}

export function effectiveAttack(p: TeamPokemon, kind: "physical" | "special"): number {
  let atk = kind === "physical" ? p.stats.atk : p.stats.spAtk;
  if (kind === "physical" && p.status?.type === "burn") atk = Math.floor(atk / 2);
  return atk;
}
