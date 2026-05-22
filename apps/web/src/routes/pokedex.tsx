import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../lib/api";
import { TypeBadge } from "../components/battle/TypeBadge";
import { Pokeball } from "../components/ui/Pokeball";
import { AudioToggle } from "../components/ui/AudioToggle";
import { audio, BGM } from "../lib/audio";

type Inventory = { shinysOwned: number[]; megasOwned: number[] };

export default function Pokedex() {
  const { isSignedIn } = useUser();
  const [items, setItems] = useState<any[]>([]);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [type, setType] = useState<string | undefined>();
  const [types, setTypes] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [inventory, setInventory] = useState<Inventory>({ shinysOwned: [], megasOwned: [] });
  const [buying, setBuying] = useState<null | "shiny" | "mega">(null);
  const limit = 24;

  // Read ?success param to show toast & refresh inventory
  const success = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("success") === "1";
  const [showSuccess, setShowSuccess] = useState(success);

  useEffect(() => {
    api.listTypes().then((r) => setTypes(r.items.map((t: any) => t.name).sort())).catch(() => {});
  }, []);

  // Pokédex BGM
  useEffect(() => {
    audio.playBgm(BGM.pokedex, 0.30);
  }, []);

  useEffect(() => {
    if (!isSignedIn) return;
    api.getInventory().then(setInventory).catch(() => {});
  }, [isSignedIn, showSuccess]);

  useEffect(() => {
    api
      .listPokemon({ limit, offset, q: q.trim() || undefined, type })
      .then((r) => { setItems(r.items); setTotal(r.total); });
  }, [offset, q, type]);

  useEffect(() => {
    if (selectedId == null) { setDetail(null); return; }
    setDetailLoading(true);
    setDetail(null);
    api.getPokemon(selectedId)
      .then(setDetail)
      .finally(() => setDetailLoading(false));
  }, [selectedId]);

  // Clear ?success after a moment
  useEffect(() => {
    if (!showSuccess) return;
    const t = setTimeout(() => {
      setShowSuccess(false);
      // Strip query param
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("success");
        window.history.replaceState({}, "", url.toString());
      }
    }, 4500);
    return () => clearTimeout(t);
  }, [showSuccess]);

  async function buy(kind: "shiny" | "mega") {
    if (!detail || !isSignedIn) return;
    setBuying(kind);
    try {
      const { url } = await api.createCheckout(detail.pokemon.pokedexId, kind);
      window.location.href = url;
    } catch (e: any) {
      alert("No se pudo iniciar la compra: " + e.message);
      setBuying(null);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield" />
      <div className="absolute inset-0 bg-gradient-to-b from-pkmn-nightDeep to-pkmn-night" />

      {showSuccess && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pixel-panel-light px-6 py-3 animate-floaty">
          <div className="font-pixel text-pkmn-hpGreen text-shadow-pixel text-xs">¡COMPRA EXITOSA!</div>
          <div className="font-pixelText text-pkmn-textCream text-base mt-1">Tu desbloqueo ya está disponible.</div>
        </div>
      )}

      <div className="relative z-10 max-w-[1500px] mx-auto p-4">
        <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
          <Link to="/" className="flex items-center gap-3">
            <Pokeball className="w-7 h-7" spinning />
            <span className="font-pixel text-pkmn-gold text-shadow-pixel">POKÉDEX</span>
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              value={q}
              onChange={(e) => { setOffset(0); setQ(e.target.value); }}
              placeholder="Buscar..."
              className="bg-pkmn-frame border-2 border-black px-3 py-2 font-pixelText text-base outline-none w-44"
            />
            <select
              value={type || ""}
              onChange={(e) => { setOffset(0); setType(e.target.value || undefined); }}
              className="bg-pkmn-frame border-2 border-black px-2 py-2 font-pixel text-[9px] uppercase"
            >
              <option value="">Todos</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <AudioToggle />
          </div>
        </div>

        <div className="grid grid-cols-12 gap-4">
          {/* List */}
          <div className={`${selectedId != null ? "col-span-12 lg:col-span-7" : "col-span-12"} transition-all`}>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {items.map((p) => (
                <button
                  key={p.pokedexId}
                  onClick={() => setSelectedId(p.pokedexId)}
                  className={`pixel-panel p-2 text-center hover:-translate-y-1 transition-transform ${
                    selectedId === p.pokedexId ? "ring-4 ring-pkmn-gold" : ""
                  }`}
                >
                  <img
                    src={p.sprites?.frontAnimated || p.sprites?.frontStatic}
                    className="pixelated mx-auto h-16 w-16 object-contain"
                    style={{ imageRendering: "pixelated" }}
                  />
                  <div className="font-pixel text-[9px] text-pkmn-gold">#{String(p.pokedexId).padStart(3, "0")}</div>
                  <div className="font-pixel text-[10px] uppercase truncate">{p.displayName}</div>
                  <div className="flex gap-0.5 justify-center mt-0.5 flex-wrap">
                    {p.types.map((t: string) => <TypeBadge key={t} type={t} size="sm" />)}
                  </div>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-3 mt-4">
              <button onClick={() => setOffset(Math.max(0, offset - limit))} disabled={offset === 0} className="action-btn bg-gray-600 text-[10px] disabled:opacity-50">‹ ANT</button>
              <span className="font-pixel text-[10px] text-pkmn-gold">{offset + 1}-{Math.min(offset + limit, total)} / {total}</span>
              <button onClick={() => setOffset(offset + limit)} disabled={offset + limit >= total} className="action-btn bg-gray-600 text-[10px] disabled:opacity-50">SIG ›</button>
            </div>
          </div>

          {/* Detail panel */}
          {selectedId != null && (
            <div className="col-span-12 lg:col-span-5">
              <DetailPanel
                detail={detail}
                loading={detailLoading}
                inventory={inventory}
                buying={buying}
                isSignedIn={!!isSignedIn}
                onClose={() => setSelectedId(null)}
                onSelectChain={(id) => setSelectedId(id)}
                onBuy={buy}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailPanel({
  detail,
  loading,
  inventory,
  buying,
  isSignedIn,
  onClose,
  onSelectChain,
  onBuy,
}: {
  detail: any;
  loading: boolean;
  inventory: Inventory;
  buying: null | "shiny" | "mega";
  isSignedIn: boolean;
  onClose: () => void;
  onSelectChain: (id: number) => void;
  onBuy: (kind: "shiny" | "mega") => void;
}) {
  if (loading || !detail) {
    return (
      <div className="pixel-panel-light p-6 sticky top-4">
        <div className="font-pixel text-pkmn-gold animate-blink text-center text-xs">CARGANDO...</div>
      </div>
    );
  }
  const p = detail.pokemon;
  const chain: any[] = detail.evolutionChain || [];
  const ownsShiny = inventory.shinysOwned.includes(p.pokedexId);
  const ownsMega = inventory.megasOwned.includes(p.pokedexId);
  const hasMega = !!p.megaEvolution;

  return (
    <div className="pixel-panel-light p-4 sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="font-pixel text-[10px] text-pkmn-gold">#{String(p.pokedexId).padStart(3, "0")}</div>
          <div className="font-pixel text-pkmn-gold text-shadow-pixel text-sm uppercase">{p.displayName}</div>
        </div>
        <button onClick={onClose} className="font-pixel text-[10px] text-pkmn-textCream hover:text-pkmn-gold border-2 border-black px-2 py-1 bg-pkmn-frame">
          ✕
        </button>
      </div>

      {/* Normal sprite + stats */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="pixel-panel p-2 flex items-center justify-center">
          <img
            src={p.sprites?.frontAnimated || p.sprites?.frontStatic}
            className="pixelated h-28 w-28 object-contain"
            style={{ imageRendering: "pixelated" }}
          />
        </div>
        <div className="pixel-panel p-2 space-y-1">
          <div className="flex gap-1 flex-wrap mb-1">
            {p.types.map((t: string) => <TypeBadge key={t} type={t} size="sm" />)}
          </div>
          <StatRow label="HP" value={p.baseStats.hp} />
          <StatRow label="ATK" value={p.baseStats.atk} />
          <StatRow label="DEF" value={p.baseStats.def} />
          <StatRow label="SPA" value={p.baseStats.spAtk} />
          <StatRow label="SPD" value={p.baseStats.spDef} />
          <StatRow label="SPE" value={p.baseStats.spe} />
        </div>
      </div>

      {/* Shiny */}
      <UnlockCard
        title="FORMA SHINY"
        unlocked={ownsShiny}
        spriteUnlocked={p.sprites?.frontShinyAnimated || p.sprites?.frontStatic}
        spriteLocked={p.sprites?.frontAnimated || p.sprites?.frontStatic}
        price="$0.99"
        kind="shiny"
        canBuy={isSignedIn}
        buying={buying === "shiny"}
        onBuy={() => onBuy("shiny")}
      />

      {/* Mega */}
      {hasMega && (
        <UnlockCard
          title={`MEGA · ${p.megaEvolution.displayName.toUpperCase()}`}
          unlocked={ownsMega}
          spriteUnlocked={p.megaEvolution.sprites?.front}
          spriteLocked={p.megaEvolution.sprites?.front}
          price="$2.99"
          kind="mega"
          canBuy={isSignedIn}
          buying={buying === "mega"}
          onBuy={() => onBuy("mega")}
          extraTypes={p.megaEvolution.types}
        />
      )}

      {!isSignedIn && (
        <div className="pixel-panel p-3 mb-3 text-center">
          <div className="font-pixelText text-pkmn-textCream text-base mb-2">
            Inicia sesión para desbloquear shinys y megas
          </div>
          <Link to="/sign-in" className="action-btn bg-gradient-to-b from-sky-400 to-blue-600 text-[10px] inline-block">
            INICIAR SESIÓN
          </Link>
        </div>
      )}

      {/* Evolution chain */}
      {chain.length > 1 && (
        <div className="pixel-panel p-3">
          <div className="font-pixel text-pkmn-gold text-shadow-pixel text-[10px] mb-3">CADENA EVOLUTIVA</div>
          <div className="flex items-center justify-around gap-1 flex-wrap">
            {chain.map((c, i) => (
              <div key={c.pokedexId} className="flex items-center gap-1">
                {i > 0 && <span className="font-pixel text-pkmn-gold text-base">›</span>}
                <button
                  onClick={() => onSelectChain(c.pokedexId)}
                  className={`flex flex-col items-center gap-1 p-1 hover:bg-black/30 transition-colors ${
                    c.pokedexId === p.pokedexId ? "ring-2 ring-pkmn-gold bg-black/40" : ""
                  }`}
                >
                  <img
                    src={c.sprites?.frontAnimated || c.sprites?.frontStatic}
                    className="pixelated h-14 w-14 object-contain"
                    style={{ imageRendering: "pixelated" }}
                  />
                  <span className="font-pixel text-[8px] text-pkmn-textCream uppercase truncate max-w-[60px]">
                    {c.displayName}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function UnlockCard({
  title,
  unlocked,
  spriteUnlocked,
  spriteLocked,
  price,
  kind,
  canBuy,
  buying,
  onBuy,
  extraTypes,
}: {
  title: string;
  unlocked: boolean;
  spriteUnlocked?: string;
  spriteLocked?: string;
  price: string;
  kind: "shiny" | "mega";
  canBuy: boolean;
  buying: boolean;
  onBuy: () => void;
  extraTypes?: string[];
}) {
  const sprite = unlocked ? spriteUnlocked : spriteLocked;
  return (
    <div className="pixel-panel p-3 mb-3">
      <div className="flex items-center justify-between mb-2">
        <div className="font-pixel text-pkmn-gold text-shadow-pixel text-[10px]">{title}</div>
        {unlocked && <span className="font-pixel text-[9px] text-pkmn-hpGreen border-2 border-black bg-black/40 px-2 py-0.5">DESBLOQUEADO</span>}
      </div>
      <div className="grid grid-cols-2 gap-3 items-center">
        <div className="relative pixel-panel p-2 flex items-center justify-center bg-black/40">
          <img
            src={sprite}
            alt={title}
            className="pixelated h-24 w-24 object-contain"
            style={{
              imageRendering: "pixelated",
              filter: unlocked ? (kind === "shiny" ? "drop-shadow(0 0 6px #ffd66e)" : undefined) : "brightness(0)",
            }}
          />
          {!unlocked && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="font-pixel text-pkmn-gold text-shadow-pixel text-xl">🔒</div>
            </div>
          )}
        </div>
        <div>
          {extraTypes && (
            <div className="flex gap-1 flex-wrap mb-2">
              {extraTypes.map((t) => <TypeBadge key={t} type={t} size="sm" />)}
            </div>
          )}
          {unlocked ? (
            <div className="font-pixelText text-pkmn-textCream text-base">
              Disponible en draft y combate.
            </div>
          ) : (
            <>
              <div className="font-pixel text-pkmn-gold text-shadow-pixel text-lg mb-2">{price}</div>
              <button
                onClick={onBuy}
                disabled={!canBuy || buying}
                className="action-btn bg-gradient-to-b from-yellow-400 to-orange-600 text-[10px] w-full disabled:opacity-50"
              >
                {buying ? "ABRIENDO..." : "DESBLOQUEAR"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: number }) {
  const pct = Math.min(100, (value / 180) * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="font-pixel text-[8px] text-pkmn-gold w-8">{label}</div>
      <div className="font-pixel text-[9px] text-pkmn-textCream w-7 tabular-nums">{value}</div>
      <div className="flex-1 h-2 border-2 border-black bg-pkmn-frame relative overflow-hidden">
        <div className="absolute inset-y-0 left-0 bg-pkmn-hpGreen" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
