import { useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api";
import { TypeBadge } from "../battle/TypeBadge";

type TeamEntry = { pokedexId: number; shiny: boolean; megaUnlocked: boolean };

type Props = {
  initial: TeamEntry[];
  onClose: () => void;
  onSave: (ids: number[], shinyIds: number[], megaIds: number[]) => Promise<void> | void;
};

export function TeamBuilder({ initial, onClose, onSave }: Props) {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [type, setType] = useState<string | undefined>();
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [types, setTypes] = useState<string[]>([]);
  const [inventory, setInventory] = useState<{ shinysOwned: number[]; megasOwned: number[] }>({
    shinysOwned: [],
    megasOwned: [],
  });
  const [buyingId, setBuyingId] = useState<number | null>(null);

  // Cache of Pokemon metadata across pages, keyed by pokedexId
  // Persists selected Pokemon data even when navigating away from their page
  const [cache, setCache] = useState<Record<number, any>>({});

  // Team state: selected pokedexIds
  const [team, setTeam] = useState<number[]>(initial.map((e) => e.pokedexId));
  // Which selected Pokemon use shiny form
  const [shinyActive, setShinyActive] = useState<Set<number>>(
    new Set(initial.filter((e) => e.shiny).map((e) => e.pokedexId))
  );
  // Which selected Pokemon have mega unlocked active
  const [megaActive, setMegaActive] = useState<Set<number>>(
    new Set(initial.filter((e) => e.megaUnlocked).map((e) => e.pokedexId))
  );

  const limit = 24;

  useEffect(() => {
    api.listTypes().then((r) => setTypes(r.items.map((t: any) => t.name).sort())).catch(() => {});
    api.getInventory().then(setInventory).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .listPokemon({ limit, offset, type, q: q.trim() || undefined })
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
        // Merge new page into cache so selected Pokemon from prior pages remain available
        setCache((prev) => {
          const next = { ...prev };
          for (const p of r.items) next[p.pokedexId] = p;
          return next;
        });
      })
      .finally(() => setLoading(false));
  }, [offset, type, q]);

  // Fetch metadata for initially-selected Pokemon that may not be on current page
  useEffect(() => {
    const missing = initial.map((e) => e.pokedexId).filter((id) => !cache[id]);
    if (missing.length === 0) return;
    Promise.all(missing.map((id) => api.getPokemon(id).then((r) => r.pokemon).catch(() => null)))
      .then((results) => {
        setCache((prev) => {
          const next = { ...prev };
          for (const p of results) if (p) next[p.pokedexId] = p;
          return next;
        });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggle(id: number) {
    setTeam((t) => {
      if (t.includes(id)) {
        // Remove from team + clean up shiny/mega active sets
        setShinyActive((s) => { const n = new Set(s); n.delete(id); return n; });
        setMegaActive((m) => { const n = new Set(m); n.delete(id); return n; });
        return t.filter((x) => x !== id);
      }
      if (t.length >= 6) return t;
      return [...t, id];
    });
  }

  function toggleShiny(id: number) {
    setShinyActive((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  function toggleMega(id: number) {
    setMegaActive((m) => {
      const n = new Set(m);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  async function buyItem(pokedexId: number, type: "shiny" | "mega") {
    setBuyingId(pokedexId);
    try {
      const r = await api.createCheckout(pokedexId, type);
      if (r.url) window.location.href = r.url;
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setBuyingId(null);
    }
  }

  const teamItems = useMemo(
    () => team.map((id) => cache[id]).filter(Boolean),
    [team, cache]
  );

  function handleSave() {
    onSave(
      team,
      team.filter((id) => shinyActive.has(id) && inventory.shinysOwned.includes(id)),
      team.filter((id) => megaActive.has(id) && inventory.megasOwned.includes(id))
    );
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4 overflow-auto">
      <div className="pixel-panel-light w-full max-w-5xl p-5 max-h-[92vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
          <h2 className="font-pixel text-pkmn-gold text-shadow-pixel">CONSTRUYE TU EQUIPO ({team.length}/6)</h2>
          <div className="flex items-center gap-2">
            <input
              value={q}
              onChange={(e) => { setOffset(0); setQ(e.target.value); }}
              placeholder="Buscar..."
              className="bg-pkmn-frame border-2 border-black px-2 py-1 font-pixelText text-lg outline-none"
            />
            <select
              value={type || ""}
              onChange={(e) => { setOffset(0); setType(e.target.value || undefined); }}
              className="bg-pkmn-frame border-2 border-black px-2 py-1 font-pixel text-[10px] uppercase"
            >
              <option value="">Todos los tipos</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-2">
          {loading ? (
            <div className="text-center py-10 font-pixel text-pkmn-gold animate-blink">CARGANDO...</div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {items.map((p) => {
                const sel = team.includes(p.pokedexId);
                const disabled = !sel && team.length >= 6;
                const ownsShiny = inventory.shinysOwned.includes(p.pokedexId);
                const ownsMega = inventory.megasOwned.includes(p.pokedexId);
                const hasMega = !!p.megaEvolution;
                const isShinyActive = shinyActive.has(p.pokedexId);
                const isMegaActive = megaActive.has(p.pokedexId);
                const buying = buyingId === p.pokedexId;

                return (
                  <div key={p.pokedexId} className="relative flex flex-col">
                    {/* Main card button */}
                    <button
                      onClick={() => toggle(p.pokedexId)}
                      disabled={disabled}
                      className={`pixel-panel p-2 text-center transition-transform flex-1 ${sel ? "ring-4 ring-pkmn-gold" : ""} ${disabled ? "opacity-40 cursor-not-allowed" : "hover:-translate-y-1"}`}
                    >
                      <img
                        src={
                          sel && isShinyActive && ownsShiny
                            ? (p.sprites?.frontShinyAnimated || p.sprites?.frontAnimated || p.sprites?.frontStatic)
                            : (p.sprites?.frontAnimated || p.sprites?.frontStatic || p.sprites?.icon)
                        }
                        alt={p.name}
                        className="pixelated mx-auto h-16 w-16 object-contain"
                        style={{ imageRendering: "pixelated" }}
                      />
                      <div className="font-pixel text-[9px] uppercase truncate text-pkmn-textCream">{p.displayName}</div>
                      <div className="text-[9px] font-pixel text-pkmn-gold">#{String(p.pokedexId).padStart(3, "0")}</div>
                      <div className="flex gap-1 justify-center mt-1 flex-wrap">
                        {p.types.map((t: string) => <TypeBadge key={t} type={t} size="sm" />)}
                      </div>
                    </button>

                    {/* Upgrade buttons — only show when selected */}
                    {sel && (
                      <div className="flex gap-1 mt-1">
                        {/* Shiny toggle / buy */}
                        {ownsShiny ? (
                          <button
                            onClick={() => toggleShiny(p.pokedexId)}
                            title={isShinyActive ? "Desactivar shiny" : "Activar shiny"}
                            className={`flex-1 font-pixel text-[8px] py-0.5 border-2 border-black transition-colors ${isShinyActive ? "bg-yellow-400 text-black" : "bg-pkmn-frame text-pkmn-gold"}`}
                          >
                            ✨
                          </button>
                        ) : (
                          <button
                            onClick={() => buyItem(p.pokedexId, "shiny")}
                            disabled={buying}
                            title="Comprar forma shiny"
                            className="flex-1 font-pixel text-[7px] py-0.5 border-2 border-black bg-pkmn-frame text-pkmn-textCream/60 hover:text-pkmn-gold hover:border-pkmn-gold transition-colors disabled:opacity-50"
                          >
                            {buying ? "..." : "✨$0.99"}
                          </button>
                        )}

                        {/* Mega toggle / buy — only if pokemon has mega */}
                        {hasMega && (
                          ownsMega ? (
                            <button
                              onClick={() => toggleMega(p.pokedexId)}
                              title={isMegaActive ? "Desactivar mega" : "Activar mega"}
                              className={`flex-1 font-pixel text-[8px] py-0.5 border-2 border-black transition-colors ${isMegaActive ? "bg-pkmn-gold text-black" : "bg-pkmn-frame text-pkmn-gold"}`}
                            >
                              M
                            </button>
                          ) : (
                            <button
                              onClick={() => buyItem(p.pokedexId, "mega")}
                              disabled={buying}
                              title="Comprar Mega Evolución"
                              className="flex-1 font-pixel text-[7px] py-0.5 border-2 border-black bg-pkmn-frame text-pkmn-textCream/60 hover:text-pkmn-gold hover:border-pkmn-gold transition-colors disabled:opacity-50"
                            >
                              {buying ? "..." : "M$2.99"}
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom bar */}
        <div className="flex items-center justify-between mt-3 gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button onClick={() => setOffset(Math.max(0, offset - limit))} disabled={offset === 0} className="action-btn bg-gray-600 disabled:opacity-50 text-[11px]">‹ ANT</button>
            <span className="font-pixel text-[10px] text-pkmn-gold">{offset + 1}-{Math.min(offset + limit, total)} / {total}</span>
            <button onClick={() => setOffset(offset + limit)} disabled={offset + limit >= total} className="action-btn bg-gray-600 disabled:opacity-50 text-[11px]">SIG ›</button>
          </div>
          <div className="flex items-center gap-2">
            {/* Team preview */}
            <div className="flex gap-1">
              {Array.from({ length: 6 }).map((_, i) => {
                const p = teamItems[i];
                const sid = p?.pokedexId;
                const isShiny = sid && shinyActive.has(sid) && inventory.shinysOwned.includes(sid);
                const isMega = sid && megaActive.has(sid) && inventory.megasOwned.includes(sid);
                return (
                  <div key={i} className="w-12 h-12 border-2 border-black bg-pkmn-frame flex items-center justify-center relative">
                    {p ? (
                      <>
                        <img
                          src={
                            isShiny
                              ? (p.sprites?.frontShinyAnimated || p.sprites?.frontAnimated || p.sprites?.icon)
                              : (p.sprites?.frontAnimated || p.sprites?.frontStatic || p.sprites?.icon)
                          }
                          className="pixelated w-10 h-10 object-contain"
                          style={{ imageRendering: "pixelated" }}
                        />
                        {isShiny && <span className="absolute top-0 right-0 text-[8px] leading-none">✨</span>}
                        {isMega && <span className="absolute bottom-0 right-0 font-pixel text-[7px] text-pkmn-gold leading-none">M</span>}
                      </>
                    ) : (
                      <span className="text-pkmn-gold/30 font-pixel text-xs">{i + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
            <button onClick={onClose} className="action-btn bg-gradient-to-b from-gray-400 to-gray-600 text-[11px]">CANCELAR</button>
            <button onClick={handleSave} disabled={team.length === 0} className="action-btn bg-gradient-to-b from-emerald-400 to-green-600 disabled:opacity-50 text-[11px]">GUARDAR</button>
          </div>
        </div>
      </div>
    </div>
  );
}
