import { getDb } from "../db/client";
import type { MegaEvolutionData, MoveDoc, MoveEffect, PokemonDoc, StatusType, TypeDoc } from "../db/schemas";

const POKE = "https://pokeapi.co/api/v2";
const SHOWDOWN = "https://play.pokemonshowdown.com/sprites";
const LIMIT = Number(process.env.SEED_LIMIT || 300);
const CONCURRENCY = 8;

// Static map: pokedexId -> mega form slug on PokeAPI
// Only the PRIMARY mega is stored (first for Pokemon with multiple megas)
const MEGA_MAP: Record<number, string> = {
  3: "venusaur-mega",
  6: "charizard-mega-x",
  9: "blastoise-mega",
  15: "beedrill-mega",
  18: "pidgeot-mega",
  65: "alakazam-mega",
  80: "slowbro-mega",
  94: "gengar-mega",
  115: "kangaskhan-mega",
  127: "pinsir-mega",
  130: "gyarados-mega",
  142: "aerodactyl-mega",
  150: "mewtwo-mega-x",
  181: "ampharos-mega",
  208: "steelix-mega",
  212: "scizor-mega",
  214: "heracross-mega",
  229: "houndoom-mega",
  248: "tyranitar-mega",
  254: "sceptile-mega",
  257: "blaziken-mega",
  260: "swampert-mega",
  282: "gardevoir-mega",
};

async function fetchJson(url: string, retries = 3): Promise<any> {
  for (let i = 0; i < retries; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
}

async function pool<T, R>(items: T[], fn: (item: T, idx: number) => Promise<R>, concurrency = CONCURRENCY): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      try {
        results[idx] = await fn(items[idx], idx);
      } catch (e) {
        console.error(`item ${idx} failed:`, e);
      }
    }
  });
  await Promise.all(workers);
  return results;
}

const STAT_MAP: Record<string, string> = {
  hp: "hp",
  attack: "atk",
  defense: "def",
  "special-attack": "spAtk",
  "special-defense": "spDef",
  speed: "spe",
};

function showdownName(name: string): string {
  return name
    .toLowerCase()
    .replace(/['.:]/g, "")
    .replace(/\s+/g, "")
    .replace(/-/g, "");
}

/**
 * Showdown uses inconsistent slugs for megas:
 *   - charizard-mega-x  →  charizard-megax
 *   - mewtwo-mega-y     →  mewtwo-megay
 *   - alakazam-mega     →  alakazam-mega   (keep hyphen)
 *   - gengar-mega       →  gengar-mega
 * Rule: collapse "-mega-x" / "-mega-y" → "-megax" / "-megay"; otherwise keep hyphen.
 */
function showdownMegaSlug(slug: string): string {
  return slug
    .toLowerCase()
    .replace(/-mega-x$/, "-megax")
    .replace(/-mega-y$/, "-megay");
}

function buildSprites(p: any) {
  const slug = showdownName(p.name);
  const genV = p.sprites?.versions?.["generation-v"]?.["black-white"]?.animated || {};
  const genVII = p.sprites?.versions?.["generation-vii"]?.icons || {};
  return {
    frontAnimated: `${SHOWDOWN}/ani/${slug}.gif`,
    backAnimated: `${SHOWDOWN}/ani-back/${slug}.gif`,
    frontShinyAnimated: `${SHOWDOWN}/ani-shiny/${slug}.gif`,
    backShinyAnimated: `${SHOWDOWN}/ani-back-shiny/${slug}.gif`,
    frontStatic: genV.front_default || p.sprites?.front_default || "",
    backStatic: genV.back_default || p.sprites?.back_default || "",
    icon: genVII.front_default || p.sprites?.front_default || "",
  };
}

function pickEffectFromMove(m: any): MoveEffect {
  const ailment = m.meta?.ailment?.name as string | undefined;
  const chance = m.meta?.ailment_chance ?? (m.effect_chance ?? 0);
  const map: Record<string, StatusType> = {
    poison: "poison",
    "bad-poison": "poison",
    burn: "burn",
    paralysis: "paralysis",
    sleep: "sleep",
    freeze: "freeze",
    confusion: "confusion",
  };
  if (ailment && map[ailment]) {
    return { kind: "status", chance: chance || 100, statusType: map[ailment] };
  }
  if (m.meta?.drain && m.meta.drain > 0) return { kind: "drain", ratio: m.meta.drain / 100 };
  if (m.meta?.drain && m.meta.drain < 0) return { kind: "recoil", ratio: Math.abs(m.meta.drain) / 100 };
  return { kind: "none" };
}

function displayName(slug: string) {
  return slug
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

async function importTypes() {
  const db = await getDb();
  const list = await fetchJson(`${POKE}/type?limit=25`);
  const docs: TypeDoc[] = [];
  await pool(list.results as { name: string; url: string }[], async (t) => {
    if (["unknown", "shadow", "stellar"].includes(t.name)) return;
    const d = await fetchJson(t.url);
    const dd = d.damage_relations;
    docs.push({
      name: t.name,
      doubleDamageTo: dd.double_damage_to.map((x: any) => x.name),
      halfDamageTo: dd.half_damage_to.map((x: any) => x.name),
      noDamageTo: dd.no_damage_to.map((x: any) => x.name),
    });
  });
  if (docs.length) {
    const ops = docs.map((d) => ({
      updateOne: { filter: { name: d.name }, update: { $set: d }, upsert: true },
    }));
    await db.collection<TypeDoc>("types").bulkWrite(ops);
  }
  console.log(`✓ types imported: ${docs.length}`);
}

const moveCache = new Map<number, MoveDoc>();

async function importMove(url: string): Promise<MoveDoc | null> {
  const m = await fetchJson(url);
  if (moveCache.has(m.id)) return moveCache.get(m.id)!;
  const dc = m.damage_class?.name as "physical" | "special" | "status";
  const doc: MoveDoc = {
    moveId: m.id,
    name: m.name,
    displayName: displayName(m.name),
    type: m.type?.name || "normal",
    power: m.power || 0,
    accuracy: m.accuracy || 100,
    pp: m.pp || 10,
    priority: m.priority || 0,
    damageClass: dc || "status",
    effect: pickEffectFromMove(m),
  };
  moveCache.set(m.id, doc);
  return doc;
}

function selectFourMoves(allMoves: MoveDoc[], pokedexId: number, types: string[]): MoveDoc[] {
  const damaging = allMoves.filter((m) => m.power > 0);
  const pool = damaging.length >= 2 ? damaging : allMoves;
  // deterministic shuffle by pokedexId
  const seeded = [...pool].sort((a, b) => {
    const sa = (a.moveId * 9301 + pokedexId * 49297) % 233280;
    const sb = (b.moveId * 9301 + pokedexId * 49297) % 233280;
    return sa - sb;
  });
  // prioritize STAB + variety of types
  const chosen: MoveDoc[] = [];
  const usedTypes = new Set<string>();
  for (const m of seeded) {
    if (chosen.length >= 4) break;
    if (m.power <= 0) continue;
    if (types.includes(m.type) && !usedTypes.has(m.type)) {
      chosen.push(m);
      usedTypes.add(m.type);
    }
  }
  for (const m of seeded) {
    if (chosen.length >= 4) break;
    if (chosen.find((x) => x.moveId === m.moveId)) continue;
    if (m.power <= 0) continue;
    if (!usedTypes.has(m.type)) {
      chosen.push(m);
      usedTypes.add(m.type);
    }
  }
  for (const m of seeded) {
    if (chosen.length >= 4) break;
    if (chosen.find((x) => x.moveId === m.moveId)) continue;
    chosen.push(m);
  }
  // fallback: tackle-like
  while (chosen.length < 4) {
    chosen.push({
      moveId: 33,
      name: "tackle",
      displayName: "Tackle",
      type: "normal",
      power: 40,
      accuracy: 100,
      pp: 35,
      priority: 0,
      damageClass: "physical",
      effect: { kind: "none" },
    });
  }
  return chosen.slice(0, 4);
}

async function fetchMegaEvolution(pokedexId: number): Promise<MegaEvolutionData | undefined> {
  const slug = MEGA_MAP[pokedexId];
  if (!slug) return undefined;
  try {
    const p = await fetchJson(`${POKE}/pokemon/${slug}`);
    const stats: any = {};
    for (const s of p.stats) {
      const k = STAT_MAP[s.stat.name];
      if (k) stats[k] = s.base_stat;
    }
    const types = p.types.map((t: any) => t.type.name);
    const sdSlug = showdownMegaSlug(slug);
    return {
      name: slug,
      displayName: displayName(slug),
      types,
      baseStats: {
        hp: stats.hp ?? 50,
        atk: stats.atk ?? 50,
        def: stats.def ?? 50,
        spAtk: stats.spAtk ?? 50,
        spDef: stats.spDef ?? 50,
        spe: stats.spe ?? 50,
      },
      sprites: {
        front: `${SHOWDOWN}/ani/${sdSlug}.gif`,
        back: `${SHOWDOWN}/ani-back/${sdSlug}.gif`,
        frontShiny: `${SHOWDOWN}/ani-shiny/${sdSlug}.gif`,
        backShiny: `${SHOWDOWN}/ani-back-shiny/${sdSlug}.gif`,
      },
    };
  } catch (e) {
    console.warn(`  ⚠ mega ${slug} failed:`, e);
    return undefined;
  }
}

async function importPokemon(idx: number): Promise<{ pokemon: PokemonDoc; moves: MoveDoc[] } | null> {
  const id = idx + 1;
  try {
    const p = await fetchJson(`${POKE}/pokemon/${id}`);
    const stats: any = {};
    for (const s of p.stats) {
      const k = STAT_MAP[s.stat.name];
      if (k) stats[k] = s.base_stat;
    }
    const types = p.types.map((t: any) => t.type.name);

    // pick movepool: prefer level-up moves to keep it manageable
    const movePoolUrls: string[] = p.moves
      .filter((mv: any) =>
        mv.version_group_details.some((d: any) => d.move_learn_method.name === "level-up")
      )
      .slice(0, 16)
      .map((mv: any) => mv.move.url);

    const fallbackPoolUrls: string[] = p.moves.slice(0, 12).map((mv: any) => mv.move.url);
    const urls = movePoolUrls.length >= 4 ? movePoolUrls : fallbackPoolUrls;

    const movesRaw = await pool(urls, (u) => importMove(u), 4);
    const moves = movesRaw.filter(Boolean) as MoveDoc[];

    const chosen = selectFourMoves(moves, id, types);

    // Fetch mega evolution if this Pokemon has one
    const megaEvolution = await fetchMegaEvolution(id);

    const pokemon: PokemonDoc = {
      pokedexId: id,
      name: p.name,
      displayName: displayName(p.name),
      types,
      baseStats: {
        hp: stats.hp ?? 50,
        atk: stats.atk ?? 50,
        def: stats.def ?? 50,
        spAtk: stats.spAtk ?? 50,
        spDef: stats.spDef ?? 50,
        spe: stats.spe ?? 50,
      },
      sprites: buildSprites(p),
      moveIds: chosen.map((m) => m.moveId),
      height: p.height,
      weight: p.weight,
      cry: p.cries?.latest ?? `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${id}.ogg`,
      ...(megaEvolution ? { megaEvolution } : {}),
    };
    if (megaEvolution) console.log(`  ★ mega found for #${id} ${pokemon.displayName}: ${megaEvolution.displayName}`);
    return { pokemon, moves: chosen };
  } catch (e) {
    console.error(`pokemon ${id} failed:`, e);
    return null;
  }
}

async function main() {
  console.log("→ connecting to mongo...");
  const db = await getDb();
  console.log("→ importing types...");
  await importTypes();
  console.log(`→ importing ${LIMIT} pokémon (with mega evolutions)...`);

  const indices = Array.from({ length: LIMIT }, (_, i) => i);
  const results = await pool(indices, importPokemon, CONCURRENCY);

  const pokemonOps: any[] = [];
  const moveOps = new Map<number, any>();

  for (const r of results) {
    if (!r) continue;
    pokemonOps.push({
      updateOne: {
        filter: { pokedexId: r.pokemon.pokedexId },
        update: { $set: r.pokemon },
        upsert: true,
      },
    });
    for (const m of r.moves) {
      moveOps.set(m.moveId, {
        updateOne: {
          filter: { moveId: m.moveId },
          update: { $set: m },
          upsert: true,
        },
      });
    }
  }

  if (pokemonOps.length) await db.collection("pokemon").bulkWrite(pokemonOps);
  if (moveOps.size) await db.collection("moves").bulkWrite([...moveOps.values()]);

  const megaCount = results.filter((r) => r?.pokemon.megaEvolution).length;
  console.log(`✓ pokémon: ${pokemonOps.length} (${megaCount} with mega evolutions)`);
  console.log(`✓ moves:   ${moveOps.size}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
