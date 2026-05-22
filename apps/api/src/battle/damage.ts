import type { TeamMove, TeamPokemon } from "../db/schemas";
import { effectiveAttack } from "./stats";
import { effectiveness } from "./typeChart";

export type DamageResult = {
  damage: number;
  effectiveness: number;
  critical: boolean;
  hit: boolean;
};

export function calcDamage(
  attacker: TeamPokemon,
  defender: TeamPokemon,
  move: TeamMove,
  level: number
): DamageResult {
  // Accuracy roll
  const accRoll = Math.random() * 100;
  if (accRoll > move.accuracy) {
    return { damage: 0, effectiveness: 1, critical: false, hit: false };
  }

  if (move.damageClass === "status" || move.power <= 0) {
    return { damage: 0, effectiveness: 1, critical: false, hit: true };
  }

  const eff = effectiveness(move.type, defender.types);
  if (eff === 0) return { damage: 0, effectiveness: 0, critical: false, hit: true };

  const atk = effectiveAttack(attacker, move.damageClass);
  const def = move.damageClass === "physical" ? defender.stats.def : defender.stats.spDef;

  const base =
    Math.floor(
      (Math.floor((Math.floor((2 * level) / 5) + 2) * move.power * (atk / Math.max(1, def))) / 50)
    ) + 2;

  const stab = attacker.types.includes(move.type) ? 1.5 : 1;
  const critical = Math.random() < 1 / 16;
  const critMult = critical ? 1.5 : 1;
  const random = 0.85 + Math.random() * 0.15;

  const damage = Math.max(1, Math.floor(base * stab * eff * critMult * random));
  return { damage, effectiveness: eff, critical, hit: true };
}
