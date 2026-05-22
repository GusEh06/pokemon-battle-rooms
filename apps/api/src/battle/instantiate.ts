import type { MegaEvolutionData, MoveDoc, PokemonDoc, TeamMove, TeamPokemon } from "../db/schemas";
import { buildStats, defaultIvs } from "./stats";

type InstantiateOptions = {
  shiny?: boolean;
  megaUnlocked?: boolean;
};

const SHOWDOWN = "https://play.pokemonshowdown.com/sprites";
function fixMegaSlug(slug: string): string {
  return slug.toLowerCase().replace(/-mega-x$/, "-megax").replace(/-mega-y$/, "-megay");
}
function patchMegaData(mega: MegaEvolutionData): MegaEvolutionData {
  const s = fixMegaSlug(mega.name);
  return {
    ...mega,
    sprites: {
      front: `${SHOWDOWN}/ani/${s}.gif`,
      back: `${SHOWDOWN}/ani-back/${s}.gif`,
      frontShiny: `${SHOWDOWN}/ani-shiny/${s}.gif`,
      backShiny: `${SHOWDOWN}/ani-back-shiny/${s}.gif`,
    },
  };
}

export function instantiatePokemon(
  p: PokemonDoc,
  moves: MoveDoc[],
  level = 50,
  options: InstantiateOptions = {}
): TeamPokemon {
  const ivs = defaultIvs();
  const { stats, maxHp } = buildStats(p.baseStats, ivs, level);
  const teamMoves: TeamMove[] = moves.map((m) => ({
    moveId: m.moveId,
    name: m.name,
    displayName: m.displayName,
    type: m.type,
    power: m.power,
    accuracy: m.accuracy,
    priority: m.priority,
    damageClass: m.damageClass,
    ppMax: m.pp,
    ppCurrent: m.pp,
    effect: m.effect,
  }));

  const shiny = options.shiny ?? false;
  const megaUnlocked = options.megaUnlocked ?? false;

  // Build sprites, swap to shiny if applicable
  const sprites = { ...p.sprites };
  if (shiny) {
    sprites.frontAnimated = p.sprites.frontShinyAnimated || p.sprites.frontAnimated;
    sprites.backAnimated = p.sprites.backShinyAnimated || p.sprites.backAnimated;
    sprites.frontStatic = p.sprites.frontShinyAnimated || p.sprites.frontStatic;
  }

  return {
    pokedexId: p.pokedexId,
    name: p.name,
    displayName: p.displayName,
    types: p.types,
    level,
    ivs,
    baseStats: p.baseStats,
    stats,
    maxHp,
    currentHp: maxHp,
    sprites,
    moves: teamMoves,
    fainted: false,
    shiny,
    cry: p.cry,
    megaUnlocked,
    megaEvolved: false,
    megaData: megaUnlocked && p.megaEvolution ? patchMegaData(p.megaEvolution) : undefined,
  };
}
