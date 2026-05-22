import { Hono } from "hono";
import { getDb } from "../db/client";
import type { PokemonDoc, MoveDoc, TypeDoc } from "../db/schemas";

export const pokedex = new Hono();

// In-memory cache: pokedexId -> chain of pokedexIds
const evolutionCache = new Map<number, number[]>();

const SHOWDOWN = "https://play.pokemonshowdown.com/sprites";

/**
 * Fix legacy/incorrect Showdown URLs for mega sprites stored in DB.
 * Old seed used `showdownName()` which stripped hyphens, breaking megas.
 * Correct Showdown convention:
 *   alakazam-mega    → alakazam-mega
 *   charizard-mega-x → charizard-megax
 */
function fixMegaSlug(slug: string): string {
  return slug.toLowerCase().replace(/-mega-x$/, "-megax").replace(/-mega-y$/, "-megay");
}

function patchMegaSprites(p: PokemonDoc): PokemonDoc {
  if (!p.megaEvolution) return p;
  const sdSlug = fixMegaSlug(p.megaEvolution.name);
  return {
    ...p,
    megaEvolution: {
      ...p.megaEvolution,
      sprites: {
        front: `${SHOWDOWN}/ani/${sdSlug}.gif`,
        back: `${SHOWDOWN}/ani-back/${sdSlug}.gif`,
        frontShiny: `${SHOWDOWN}/ani-shiny/${sdSlug}.gif`,
        backShiny: `${SHOWDOWN}/ani-back-shiny/${sdSlug}.gif`,
      },
    },
  };
}

async function fetchEvolutionChain(pokedexId: number): Promise<number[]> {
  if (evolutionCache.has(pokedexId)) return evolutionCache.get(pokedexId)!;
  try {
    // 1) species
    const speciesRes = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${pokedexId}`);
    if (!speciesRes.ok) return [];
    const species: any = await speciesRes.json();
    const chainUrl = species.evolution_chain?.url;
    if (!chainUrl) return [];
    // 2) chain
    const chainRes = await fetch(chainUrl);
    if (!chainRes.ok) return [];
    const chain: any = await chainRes.json();
    // 3) walk
    const ids: number[] = [];
    function walk(node: any) {
      if (!node?.species?.url) return;
      const m = String(node.species.url).match(/\/pokemon-species\/(\d+)\/?$/);
      if (m) ids.push(parseInt(m[1], 10));
      for (const next of node.evolves_to || []) walk(next);
    }
    walk(chain.chain);
    evolutionCache.set(pokedexId, ids);
    // Cache for all members of the chain (same chain)
    for (const id of ids) evolutionCache.set(id, ids);
    return ids;
  } catch (err) {
    console.error("evolution chain fetch failed:", err);
    return [];
  }
}

pokedex.get("/pokemon", async (c) => {
  const limit = Math.min(Number(c.req.query("limit") || 30), 300);
  const offset = Number(c.req.query("offset") || 0);
  const type = c.req.query("type");
  const q = c.req.query("q");
  const filter: any = {};
  if (type) filter.types = type;
  if (q) filter.name = { $regex: q.toLowerCase(), $options: "i" };
  const db = await getDb();
  const itemsRaw = await db
    .collection<PokemonDoc>("pokemon")
    .find(filter, { projection: { _id: 0 } })
    .sort({ pokedexId: 1 })
    .skip(offset)
    .limit(limit)
    .toArray();
  const items = itemsRaw.map(patchMegaSprites);
  const total = await db.collection<PokemonDoc>("pokemon").countDocuments(filter);
  return c.json({ items, total, offset, limit });
});

pokedex.get("/pokemon/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const db = await getDb();
  const raw = await db
    .collection<PokemonDoc>("pokemon")
    .findOne({ pokedexId: id }, { projection: { _id: 0 } });
  if (!raw) return c.json({ error: "not found" }, 404);
  const p = patchMegaSprites(raw);
  const moves = await db
    .collection<MoveDoc>("moves")
    .find({ moveId: { $in: p.moveIds } }, { projection: { _id: 0 } })
    .toArray();

  // Evolution chain (on-demand, cached)
  const chainIds = await fetchEvolutionChain(id);
  const chain = chainIds.length
    ? await db
        .collection<PokemonDoc>("pokemon")
        .find(
          { pokedexId: { $in: chainIds } },
          { projection: { _id: 0, pokedexId: 1, name: 1, displayName: 1, types: 1, sprites: 1 } }
        )
        .toArray()
    : [];
  // Preserve evolution order
  const chainSorted = chainIds
    .map((cid) => chain.find((x) => x.pokedexId === cid))
    .filter(Boolean);

  return c.json({ pokemon: p, moves, evolutionChain: chainSorted });
});

pokedex.get("/types", async (c) => {
  const db = await getDb();
  const types = await db.collection<TypeDoc>("types").find({}, { projection: { _id: 0 } }).toArray();
  return c.json({ items: types });
});
