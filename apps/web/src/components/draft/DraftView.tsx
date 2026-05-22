import { useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api";
import { TypeBadge } from "../battle/TypeBadge";

type DraftAction = {
  kind: "ban" | "pick";
  playerId: string;
  pokedexId: number;
  shiny?: boolean;
  mega?: boolean;
  auto: boolean;
};

type DraftState = {
  firstPlayerId: string;
  phase: "ban1" | "pick1" | "ban2" | "pick2" | "complete";
  currentPlayerId: string;
  turnDeadline: number;
  turnDurationMs: number;
  actions: DraftAction[];
};

type Props = {
  room: any;
  playerId: string;
  send: (msg: any) => void;
};

const PHASE_LABEL: Record<string, string> = {
  ban1: "FASE 1 · BANEOS",
  pick1: "FASE 1 · PICKS",
  ban2: "FASE 2 · BANEOS",
  pick2: "FASE 2 · PICKS",
  complete: "DRAFT COMPLETO",
};

export function DraftView({ room, playerId, send }: Props) {
  const draft: DraftState | null = room.draft || null;
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [type, setType] = useState<string | undefined>();
  const [q, setQ] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [cache, setCache] = useState<Record<number, any>>({});
  const [inventory, setInventory] = useState<{ shinysOwned: number[]; megasOwned: number[] }>({
    shinysOwned: [],
    megasOwned: [],
  });
  const [pickModal, setPickModal] = useState<{ pokedexId: number } | null>(null);
  const [now, setNow] = useState(Date.now());

  const limit = 18; // 6 cols x 3 rows fits without scroll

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
        setCache((prev) => {
          const next = { ...prev };
          for (const p of r.items) next[p.pokedexId] = p;
          return next;
        });
      })
      .finally(() => setLoading(false));
  }, [offset, type, q]);

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(i);
  }, []);

  const banned = useMemo(
    () => new Set((draft?.actions || []).filter((a) => a.kind === "ban").map((a) => a.pokedexId)),
    [draft]
  );
  const picked = useMemo(
    () => new Map((draft?.actions || []).filter((a) => a.kind === "pick").map((a) => [a.pokedexId, a])),
    [draft]
  );

  const myPicks = useMemo(
    () => (draft?.actions || []).filter((a) => a.kind === "pick" && a.playerId === playerId),
    [draft, playerId]
  );
  const oppPicks = useMemo(
    () => (draft?.actions || []).filter((a) => a.kind === "pick" && a.playerId !== playerId),
    [draft, playerId]
  );
  const myBans = useMemo(
    () => (draft?.actions || []).filter((a) => a.kind === "ban" && a.playerId === playerId),
    [draft, playerId]
  );
  const oppBans = useMemo(
    () => (draft?.actions || []).filter((a) => a.kind === "ban" && a.playerId !== playerId),
    [draft, playerId]
  );

  if (!draft) return null;

  const myTurn = draft.currentPlayerId === playerId;
  const isBan = draft.phase === "ban1" || draft.phase === "ban2";
  const isPick = draft.phase === "pick1" || draft.phase === "pick2";
  const timeLeftMs = Math.max(0, draft.turnDeadline - now);
  const timeLeftS = Math.ceil(timeLeftMs / 1000);
  const timeFrac = Math.max(0, Math.min(1, timeLeftMs / draft.turnDurationMs));
  const timerColor =
    timeFrac > 0.5 ? "bg-pkmn-hpGreen" : timeFrac > 0.28 ? "bg-pkmn-hpYellow" : "bg-pkmn-hpRed";

  const me = room.players.find((p: any) => p.id === playerId);
  const other = room.players.find((p: any) => p.id !== playerId);

  function onCardClick(p: any) {
    if (!myTurn) return;
    if (banned.has(p.pokedexId) || picked.has(p.pokedexId)) return;
    if (isBan) {
      send({ type: "draft:ban", pokedexId: p.pokedexId });
    } else if (isPick) {
      // Always show modal on pick so user can choose normal vs shiny (and mega if owned)
      setPickModal({ pokedexId: p.pokedexId });
    }
  }

  function confirmPick(shiny: boolean, mega: boolean) {
    if (!pickModal) return;
    send({ type: "draft:pick", pokedexId: pickModal.pokedexId, shiny, mega });
    setPickModal(null);
  }

  return (
    <div className="grid grid-cols-12 gap-3 h-full">
      {/* LEFT: my panel */}
      <div className="col-span-12 lg:col-span-3 order-1 flex">
        <PlayerPanel
          name={`${me?.name || "TÚ"} (TÚ)`}
          picks={myPicks}
          bans={myBans}
          cache={cache}
          highlight={myTurn}
          align="left"
        />
      </div>

      {/* CENTER: turn indicator + grid */}
      <div className="col-span-12 lg:col-span-6 order-2 flex flex-col gap-2 min-h-0">
        {/* Turn / timer header */}
        <div className="pixel-panel-light p-2">
          <div className="flex items-center justify-between gap-3 mb-1">
            <div className="font-pixel text-pkmn-gold text-shadow-pixel text-[11px]">
              {PHASE_LABEL[draft.phase] || draft.phase}
            </div>
            <div
              className={`font-pixel text-[11px] px-3 py-1 border-2 border-black ${
                myTurn ? "bg-pkmn-hpGreen text-black animate-pulse" : "bg-gray-600 text-pkmn-textCream"
              }`}
            >
              {myTurn ? (isBan ? "TU TURNO · BANEÁ" : "TU TURNO · ELEGÍ") : "TURNO DEL RIVAL"}
            </div>
            <div className="font-pixel text-[14px] text-pkmn-textCream tabular-nums">{timeLeftS}s</div>
          </div>
          <div className="h-2 border-2 border-black bg-pkmn-frame relative overflow-hidden">
            <div
              className={`absolute inset-y-0 left-0 ${timerColor} transition-all duration-200`}
              style={{ width: `${timeFrac * 100}%` }}
            />
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <input
            value={q}
            onChange={(e) => { setOffset(0); setQ(e.target.value); }}
            placeholder="Buscar..."
            className="bg-pkmn-frame border-2 border-black px-2 py-1 font-pixelText text-base outline-none flex-1 min-w-0"
          />
          <select
            value={type || ""}
            onChange={(e) => { setOffset(0); setType(e.target.value || undefined); }}
            className="bg-pkmn-frame border-2 border-black px-2 py-1 font-pixel text-[9px] uppercase"
          >
            <option value="">Todos</option>
            {types.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button onClick={() => setOffset(Math.max(0, offset - limit))} disabled={offset === 0} className="action-btn bg-gray-600 disabled:opacity-50 text-[10px] !px-2 !py-1">‹</button>
          <span className="font-pixel text-[9px] text-pkmn-gold tabular-nums">{offset + 1}-{Math.min(offset + limit, total)}/{total}</span>
          <button onClick={() => setOffset(offset + limit)} disabled={offset + limit >= total} className="action-btn bg-gray-600 disabled:opacity-50 text-[10px] !px-2 !py-1">›</button>
        </div>

        {/* Grid — fixed area, no scroll */}
        <div className="pixel-panel-light p-2 flex-1 min-h-0">
          {loading ? (
            <div className="text-center py-10 font-pixel text-pkmn-gold animate-blink">CARGANDO...</div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 h-full">
              {items.map((p) => {
                const isBanned = banned.has(p.pokedexId);
                const pickInfo = picked.get(p.pokedexId);
                const isPickedByMe = pickInfo && pickInfo.playerId === playerId;
                const isPickedByOpp = pickInfo && pickInfo.playerId !== playerId;
                const disabled = !myTurn || isBanned || !!pickInfo;
                return (
                  <button
                    key={p.pokedexId}
                    onClick={() => onCardClick(p)}
                    disabled={disabled}
                    className={`relative pixel-panel p-1 text-center transition-transform ${
                      !disabled ? "hover:-translate-y-1" : ""
                    } ${isBanned ? "opacity-40" : ""} ${isPickedByMe ? "ring-4 ring-pkmn-gold" : ""} ${isPickedByOpp ? "ring-4 ring-red-500" : ""}`}
                  >
                    <img
                      src={p.sprites?.frontAnimated || p.sprites?.frontStatic || p.sprites?.icon}
                      alt={p.name}
                      className="pixelated mx-auto h-12 w-12 object-contain"
                      style={{ imageRendering: "pixelated", filter: isBanned ? "grayscale(1)" : undefined }}
                    />
                    <div className="font-pixel text-[8px] uppercase truncate text-pkmn-textCream leading-tight">{p.displayName}</div>
                    <div className="flex gap-0.5 justify-center mt-0.5 flex-wrap">
                      {p.types.slice(0, 2).map((t: string) => <TypeBadge key={t} type={t} size="sm" />)}
                    </div>
                    {isBanned && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="font-pixel text-red-500 text-3xl text-shadow-pixel">X</div>
                      </div>
                    )}
                    {isPickedByMe && (
                      <div className="absolute top-0.5 right-0.5 font-pixel text-[8px] text-pkmn-gold bg-black/70 px-1">YO</div>
                    )}
                    {isPickedByOpp && (
                      <div className="absolute top-0.5 right-0.5 font-pixel text-[8px] text-red-300 bg-black/70 px-1">RIV</div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: opponent panel */}
      <div className="col-span-12 lg:col-span-3 order-3 flex">
        <PlayerPanel
          name={other?.name || "RIVAL"}
          picks={oppPicks}
          bans={oppBans}
          cache={cache}
          highlight={!myTurn}
          align="right"
        />
      </div>

      {pickModal && (
        <PickConfirmModal
          pokemon={cache[pickModal.pokedexId] || items.find((x) => x.pokedexId === pickModal.pokedexId)}
          ownsShiny={inventory.shinysOwned.includes(pickModal.pokedexId)}
          ownsMega={inventory.megasOwned.includes(pickModal.pokedexId)}
          onConfirm={confirmPick}
          onCancel={() => setPickModal(null)}
        />
      )}
    </div>
  );
}

function PlayerPanel({
  name,
  picks,
  bans,
  cache,
  highlight,
  align,
}: {
  name: string;
  picks: DraftAction[];
  bans: DraftAction[];
  cache: Record<number, any>;
  highlight?: boolean;
  align: "left" | "right";
}) {
  return (
    <div className={`pixel-panel p-2 w-full flex flex-col ${highlight ? "ring-2 ring-pkmn-gold" : ""}`}>
      <div className={`font-pixel text-pkmn-gold text-shadow-pixel text-[10px] mb-2 ${align === "right" ? "text-right" : ""}`}>
        {name}
      </div>

      {/* Team — 6 slots vertically, 2 cols */}
      <div className="mb-3">
        <div className={`font-pixel text-[8px] text-pkmn-textCream/70 mb-1 ${align === "right" ? "text-right" : ""}`}>
          EQUIPO ({picks.length}/6)
        </div>
        <div className="grid grid-cols-2 gap-1">
          {Array.from({ length: 6 }).map((_, i) => {
            const a = picks[i];
            const p = a && cache[a.pokedexId];
            return (
              <div key={i} className="aspect-square border-2 border-black bg-pkmn-frame flex items-center justify-center relative">
                {p ? (
                  <>
                    <img
                      src={a.shiny ? (p.sprites?.frontShinyAnimated || p.sprites?.frontAnimated || p.sprites?.frontStatic) : (p.sprites?.frontAnimated || p.sprites?.frontStatic || p.sprites?.icon)}
                      className="pixelated w-full h-full object-contain p-1"
                      style={{ imageRendering: "pixelated" }}
                    />
                    {a.shiny && <span className="absolute top-0 right-0 text-[9px] leading-none">★</span>}
                    {a.mega && <span className="absolute bottom-0 right-0 font-pixel text-[7px] text-pkmn-gold leading-none bg-black/70 px-0.5">M</span>}
                  </>
                ) : (
                  <span className="text-pkmn-gold/30 font-pixel text-xs">{i + 1}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bans — small icons below */}
      <div className="flex-1 min-h-0">
        <div className={`font-pixel text-[8px] text-pkmn-textCream/70 mb-1 ${align === "right" ? "text-right" : ""}`}>
          BANEOS ({bans.length})
        </div>
        <div className="grid grid-cols-3 gap-1">
          {bans.map((a, i) => {
            const p = cache[a.pokedexId];
            return (
              <div key={i} className="aspect-square border-2 border-black bg-pkmn-frame flex items-center justify-center relative opacity-60">
                {p ? (
                  <img
                    src={p.sprites?.frontAnimated || p.sprites?.frontStatic || p.sprites?.icon}
                    className="pixelated w-full h-full object-contain p-0.5"
                    style={{ imageRendering: "pixelated", filter: "grayscale(1)" }}
                  />
                ) : null}
                <span className="absolute inset-0 flex items-center justify-center font-pixel text-red-500 text-base">×</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PickConfirmModal({
  pokemon,
  ownsShiny,
  ownsMega,
  onConfirm,
  onCancel,
}: {
  pokemon: any;
  ownsShiny: boolean;
  ownsMega: boolean;
  onConfirm: (shiny: boolean, mega: boolean) => void;
  onCancel: () => void;
}) {
  const [shiny, setShiny] = useState(false);
  const [mega, setMega] = useState(false);
  const hasMega = !!pokemon?.megaEvolution;
  const hasShinySprite = !!pokemon?.sprites?.frontShinyAnimated;

  // If user doesn't own shiny and has no mega option, just confirm normal directly
  // (skip the modal entirely — but keep modal mounted in parent; here we just hide shiny card)
  const showShinyCard = ownsShiny;

  return (
    <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-4">
      <div className="pixel-panel-light w-full max-w-lg p-5">
        <h3 className="font-pixel text-pkmn-gold text-shadow-pixel text-[11px] mb-1">
          ELEGIR {pokemon?.displayName?.toUpperCase()}
        </h3>
        <p className="font-pixelText text-pkmn-textCream/70 text-base mb-4">
          {showShinyCard ? "¿Qué forma querés usar?" : "Confirmá tu elección"}
        </p>

        {/* Options */}
        <div className={`grid gap-3 mb-4 ${showShinyCard ? "grid-cols-2" : "grid-cols-1 max-w-[220px] mx-auto"}`}>
          {/* Normal */}
          <button
            onClick={() => setShiny(false)}
            className={`pixel-panel p-3 text-center transition-all ${
              !shiny ? "ring-4 ring-pkmn-gold -translate-y-1" : "opacity-70 hover:opacity-100"
            }`}
          >
            <div className="font-pixel text-pkmn-textCream text-[10px] mb-2">NORMAL</div>
            <img
              src={pokemon?.sprites?.frontAnimated || pokemon?.sprites?.frontStatic}
              className="pixelated mx-auto h-20 w-20 object-contain"
              style={{ imageRendering: "pixelated" }}
            />
          </button>

          {/* Shiny — only render if owned */}
          {showShinyCard && (
            <button
              onClick={() => setShiny(true)}
              className={`pixel-panel p-3 text-center transition-all ${
                shiny ? "ring-4 ring-pkmn-gold -translate-y-1" : "opacity-70 hover:opacity-100"
              }`}
            >
              <div className="font-pixel text-yellow-300 text-[10px] mb-2">SHINY ★</div>
              <img
                src={hasShinySprite ? pokemon.sprites.frontShinyAnimated : pokemon?.sprites?.frontStatic}
                className="pixelated mx-auto h-20 w-20 object-contain"
                style={{
                  imageRendering: "pixelated",
                  filter: "drop-shadow(0 0 4px #ffd66e)",
                }}
              />
            </button>
          )}
        </div>

        {/* Mega checkbox if owned */}
        {ownsMega && hasMega && (
          <label className="flex items-center gap-2 font-pixelText text-pkmn-textCream text-lg cursor-pointer pixel-panel p-2 mb-3">
            <input type="checkbox" checked={mega} onChange={(e) => setMega(e.target.checked)} />
            <span>Habilitar <b className="text-pkmn-gold">MEGA EVOLUCIÓN</b> ({pokemon.megaEvolution.displayName})</span>
          </label>
        )}

        {/* Action buttons */}
        <div className="flex gap-2">
          <button onClick={onCancel} className="flex-1 action-btn bg-gradient-to-b from-gray-400 to-gray-600 text-[11px]">
            CANCELAR
          </button>
          <button onClick={() => onConfirm(shiny && ownsShiny, mega && ownsMega)} className="flex-1 action-btn bg-gradient-to-b from-emerald-400 to-green-600 text-[11px]">
            CONFIRMAR
          </button>
        </div>
      </div>
    </div>
  );
}
