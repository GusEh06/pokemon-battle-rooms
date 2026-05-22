import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth, SignedIn, SignedOut, RedirectToSignIn } from "@clerk/clerk-react";
import { api } from "../lib/api";
import { getRoomIdentity } from "../lib/identity";
import { audio, BGM, randomBattleBgm } from "../lib/audio";
import { useBattleSocket, type WsMessage } from "../hooks/useBattleSocket";
import { NameplateCard } from "../components/battle/NameplateCard";
import { PokemonSprite } from "../components/battle/PokemonSprite";
import { MoveButton } from "../components/battle/MoveButton";
import { ActionMenu } from "../components/battle/ActionMenu";
import { DialogBox } from "../components/battle/DialogBox";
import { Pokeball } from "../components/ui/Pokeball";
import { AudioToggle } from "../components/ui/AudioToggle";
import { AnimatePresence, motion } from "framer-motion";

type ViewMode = "menu" | "fight" | "switch";

export default function Battle() {
  return (
    <>
      <SignedIn><BattleContent /></SignedIn>
      <SignedOut><RedirectToSignIn /></SignedOut>
    </>
  );
}

function BattleContent() {
  const { code } = useParams({ from: "/battle/$code" });
  const nav = useNavigate();
  const { userId } = useAuth();
  const [room, setRoom] = useState<any>(null);
  const [view, setView] = useState<ViewMode>("menu");
  const [dialog, setDialog] = useState<string>("");
  const [submittedAction, setSubmittedAction] = useState(false);
  const [shake, setShake] = useState<{ side: "player" | "enemy"; n: number } | null>(null);
  const [flash, setFlash] = useState<{ side: "player" | "enemy"; n: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; color: string } | null>(null);
  const [screenShake, setScreenShake] = useState(0);
  const [megaToggle, setMegaToggle] = useState(false); // user toggled MEGA for next move
  const sceneRef = useRef<HTMLDivElement>(null);

  const playerId = userId || getRoomIdentity(code);

  // Battle BGM — pick a random battle track each match
  useEffect(() => {
    audio.playBgm(randomBattleBgm(), 0.40);
    return () => audio.stopBgm();
  }, []);

  const { send } = useBattleSocket(code, playerId, async (msg: WsMessage) => {
    if (msg.type === "room:state" || msg.type === "battle:start") {
      setRoom(msg.room);
      // Play active Pokémon cries on battle start
      if (msg.type === "battle:start") {
        const myP = msg.room?.players?.find((p: any) => p.id === playerId);
        const oppP = msg.room?.players?.find((p: any) => p.id !== playerId);
        if (myP) audio.playCry(myP.team[myP.activeIndex]?.cry);
        setTimeout(() => {
          if (oppP) audio.playCry(oppP.team[oppP.activeIndex]?.cry);
        }, 900);
      }
    }
    if (msg.type === "turn:resolved") {
      await playEvents(msg.events);
      setRoom(msg.room);
      setSubmittedAction(false);
      setMegaToggle(false);
      setView("menu");
    }
    if (msg.type === "battle:end") {
      const meWon = playerId === msg.winnerId;
      setDialog(meWon ? "¡Has ganado el combate!" : "Has sido derrotado...");
      setTimeout(() => nav({ to: "/" }), 4000);
    }
  });

  useEffect(() => { api.getRoom(code).then((r) => setRoom(r.room)).catch(() => {}); }, [code]);

  if (!room || !playerId) {
    return <div className="min-h-screen flex items-center justify-center font-pixel text-pkmn-gold">Cargando combate...</div>;
  }

  const me = room.players.find((p: any) => p.id === playerId);
  const opp = room.players.find((p: any) => p.id !== playerId);
  if (!me || !opp) return null;

  const myActive = me.team[me.activeIndex];
  const oppActive = opp.team[opp.activeIndex];

  // Can this Pokemon mega evolve right now?
  const canMega = myActive?.megaUnlocked && !myActive?.megaEvolved && !me?.megaUsed;

  async function playEvents(events: any[]) {
    for (const e of events) {
      await applyEvent(e);
    }
  }

  function applyEvent(e: any): Promise<void> {
    return new Promise((resolve) => {
      const isMe = e.playerId === playerId;
      const side: "player" | "enemy" = isMe ? "player" : "enemy";
      switch (e.kind) {
        case "message":
          setDialog(e.text);
          return void setTimeout(resolve, Math.min(2000, 600 + e.text.length * 22));
        case "use-move":
          return void setTimeout(resolve, 200);
        case "mega-evolve": {
          setDialog(e.text || `${e.pokemonName} has Mega Evolved into ${e.megaName}!`);
          audio.playSfx("mega");
          return void setTimeout(resolve, 1200);
        }
        case "damage": {
          setFlash({ side, n: Date.now() });
          setShake({ side, n: Date.now() });
          setScreenShake(Date.now());
          if (e.effectiveness > 1) {
            audio.playSfx("super-effective");
            setToast({ text: "¡SUPER EFECTIVO!", color: "text-pkmn-hpRed" });
          } else if (e.effectiveness === 0) {
            setToast({ text: "NO AFECTA", color: "text-gray-300" });
          } else if (e.effectiveness > 0 && e.effectiveness < 1) {
            audio.playSfx("not-very");
            setToast({ text: "POCO EFECTIVO", color: "text-yellow-300" });
          } else {
            audio.playSfx("hit");
          }
          if (e.critical) {
            setTimeout(() => {
              audio.playSfx("critical");
              setToast({ text: "¡CRITICO!", color: "text-pkmn-gold" });
            }, 200);
          }
          setTimeout(() => setToast(null), 1100);
          setRoom((r: any) => {
            if (!r) return r;
            const copy = structuredClone(r);
            const target = copy.players.find((p: any) => p.id === e.playerId);
            if (target) target.team[target.activeIndex].currentHp = e.hpAfter;
            return copy;
          });
          return void setTimeout(resolve, 800);
        }
        case "status-tick": {
          setRoom((r: any) => {
            const copy = structuredClone(r);
            const t = copy.players.find((p: any) => p.id === e.playerId);
            if (t) t.team[t.activeIndex].currentHp = e.hpAfter;
            return copy;
          });
          setShake({ side, n: Date.now() });
          return void setTimeout(resolve, 500);
        }
        case "status-applied":
          setRoom((r: any) => {
            const copy = structuredClone(r);
            const t = copy.players.find((p: any) => p.id === e.playerId);
            if (t) t.team[t.activeIndex].status = { type: e.status, turnsLeft: 3 };
            return copy;
          });
          return void setTimeout(resolve, 350);
        case "status-cleared":
          setRoom((r: any) => {
            const copy = structuredClone(r);
            const t = copy.players.find((p: any) => p.id === e.playerId);
            if (t) t.team[t.activeIndex].status = undefined;
            return copy;
          });
          return void setTimeout(resolve, 200);
        case "faint": {
          audio.playSfx("faint");
          setRoom((r: any) => {
            const copy = structuredClone(r);
            const t = copy.players.find((p: any) => p.id === e.playerId);
            if (t) t.team[t.activeIndex].fainted = true;
            return copy;
          });
          return void setTimeout(resolve, 1000);
        }
        case "switch": {
          // Play cry of the incoming Pokémon
          setRoom((r: any) => {
            const copy = structuredClone(r);
            const t = copy.players.find((p: any) => p.id === e.playerId);
            if (t) {
              t.activeIndex = e.teamIndex;
              audio.playCry(t.team[e.teamIndex]?.cry);
            }
            return copy;
          });
          return void setTimeout(resolve, 500);
        }
        default:
          return void setTimeout(resolve, 80);
      }
    });
  }

  function chooseMove(idx: number) {
    if (submittedAction) return;
    send({ type: "action", action: { kind: "move", moveIndex: idx, mega: megaToggle && canMega } });
    setSubmittedAction(true);
    setMegaToggle(false);
    setView("menu");
    setDialog("Esperando al rival...");
  }

  function chooseSwitch(idx: number) {
    if (submittedAction) return;
    send({ type: "action", action: { kind: "switch", teamIndex: idx } });
    setSubmittedAction(true);
    setView("menu");
    setDialog("Esperando al rival...");
  }

  function chooseRun() {
    if (submittedAction) return;
    send({ type: "action", action: { kind: "run" } });
    setSubmittedAction(true);
    setDialog("Te das a la fuga...");
  }

  const defaultDialog = submittedAction
    ? "Esperando al rival..."
    : `${myActive?.displayName?.toUpperCase()} espera tu orden.`;

  // Determine active sprites (mega-evolved may have different sprites)
  const mySprite = myActive?.sprites?.backAnimated || myActive?.sprites?.backStatic;
  const oppSprite = oppActive?.sprites?.frontAnimated || oppActive?.sprites?.frontStatic;

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-pkmn-nightDeep">
      <div className="relative z-30 flex items-center justify-between bg-pkmn-night/80 border-b-2 border-black px-3 h-[52px] backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <Pokeball className="w-7 h-7" spinning />
          <Link to="/pokedex" className="tab">Pokédex</Link>
          <span className="tab">Escenario Arena</span>
        </div>
        <div className="absolute left-1/2 -translate-x-1/2 pixel-panel-light px-5 py-2">
          <span className="tab active !border-b-0 !pb-0">Arena de Combate</span>
        </div>
        <div className="flex items-center gap-2">
          <AudioToggle />
          <button onClick={() => nav({ to: "/" })} className="action-btn bg-gradient-to-b from-gray-500 to-gray-700 text-[10px] !py-1.5 !px-3">= MENU</button>
        </div>
      </div>

      <motion.div
        ref={sceneRef}
        animate={screenShake ? { x: [0, -8, 8, -4, 4, 0], y: [0, 4, -4, 2, -2, 0] } : { x: 0, y: 0 }}
        transition={{ duration: 0.4 }}
        key={screenShake}
        className="relative h-[calc(100vh-52px)] overflow-hidden"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0e2c] via-[#161b48] to-[#3a2868]" />
        <div className="absolute inset-0 starfield" />
        <motion.div className="cloud" style={{ top: "12%", left: "-10%" }} animate={{ x: ["0%", "120vw"] }} transition={{ duration: 60, repeat: Infinity, ease: "linear" }} />
        <motion.div className="cloud" style={{ top: "20%", left: "-20%", width: 80 }} animate={{ x: ["0%", "120vw"] }} transition={{ duration: 80, repeat: Infinity, ease: "linear", delay: 10 }} />
        <motion.div className="cloud" style={{ top: "8%", left: "-30%", width: 160 }} animate={{ x: ["0%", "130vw"] }} transition={{ duration: 100, repeat: Infinity, ease: "linear", delay: 25 }} />

        <div className="absolute top-3 left-3 z-20">
          <NameplateCard pokemon={myActive} side="player" />
        </div>
        <div className="absolute top-3 right-3 z-20">
          <NameplateCard pokemon={oppActive} side="enemy" showHpNumbers />
        </div>

        {/* Mega indicator badge */}
        {myActive?.megaEvolved && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pixel-panel px-3 py-1">
            <span className="font-pixel text-[9px] text-pkmn-gold text-shadow-pixel">MEGA</span>
          </div>
        )}

        <div className="absolute" style={{ right: "8%", top: "22%" }}>
          <div className="relative flex flex-col items-center">
            <PokemonSprite
              src={oppSprite}
              alt={oppActive.name}
              side="enemy"
              fainted={oppActive.fainted}
              shake={shake?.side === "enemy" ? shake.n : 0}
              flash={flash?.side === "enemy" ? flash.n : 0}
            />
            <div className="platform" style={{ width: 280, height: 70, marginTop: -20 }} />
          </div>
        </div>

        <div className="absolute" style={{ left: "6%", bottom: "28%" }}>
          <div className="relative flex flex-col items-center">
            <PokemonSprite
              src={mySprite}
              alt={myActive.name}
              side="player"
              fainted={myActive.fainted}
              shake={shake?.side === "player" ? shake.n : 0}
              flash={flash?.side === "player" ? flash.n : 0}
            />
            <div className="platform" style={{ width: 360, height: 90, marginTop: -30 }} />
          </div>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.text}
              initial={{ scale: 0.4, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 1.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 12 }}
              className={`absolute top-1/3 left-1/2 -translate-x-1/2 z-30 font-pixel text-2xl ${toast.color} text-shadow-pixel`}
              style={{ textShadow: "3px 3px 0 #000" }}
            >
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="absolute bottom-3 left-3 right-3 z-20 grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
          <div className="h-[110px]">
            <DialogBox text={dialog || defaultDialog} />
          </div>
          <div className="h-[230px]">
            <AnimatePresence mode="wait">
              {view === "menu" && !submittedAction && !myActive.fainted && (
                <motion.div key="menu" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="h-full flex flex-col justify-end gap-3">
                  <div className="pixel-panel-light p-3 flex-1 flex items-center justify-between gap-2">
                    <div className="font-pixel text-[12px] text-pkmn-gold">¿Qué hará {myActive.displayName}?</div>
                    {/* Mega toggle button */}
                    {canMega && (
                      <button
                        onClick={() => setMegaToggle((v) => !v)}
                        className={`font-pixel text-[9px] px-3 py-1.5 border-2 border-black transition-all ${megaToggle ? "bg-pkmn-gold text-black animate-pulse" : "bg-pkmn-frame text-pkmn-gold hover:border-pkmn-gold"}`}
                      >
                        MEGA
                      </button>
                    )}
                  </div>
                  <ActionMenu onSelect={(k) => {
                    if (k === "fight") setView("fight");
                    else if (k === "pokemon") setView("switch");
                    else if (k === "run") chooseRun();
                  }} />
                </motion.div>
              )}
              {view === "fight" && !submittedAction && (
                <motion.div key="fight" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="grid grid-cols-2 gap-2 h-full relative">
                  {myActive.moves.map((m: any, i: number) => (
                    <MoveButton key={i} move={m} disabled={m.ppCurrent <= 0} onClick={() => chooseMove(i)} />
                  ))}
                  {/* Mega indicator in fight view */}
                  {megaToggle && canMega && (
                    <div className="absolute -top-6 left-0 right-0 text-center font-pixel text-[9px] text-pkmn-gold animate-pulse">
                      MEGA ACTIVADO
                    </div>
                  )}
                  <button onClick={() => setView("menu")} className="absolute -top-2 -right-2 action-btn bg-gray-700 text-[10px] !py-1 !px-2">‹ Atrás</button>
                </motion.div>
              )}
              {view === "switch" && (
                <motion.div key="switch" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="grid grid-cols-3 gap-2 h-full">
                  {me.team.map((p: any, i: number) => (
                    <button
                      key={i}
                      disabled={p.fainted || i === me.activeIndex}
                      onClick={() => chooseSwitch(i)}
                      className="pixel-panel p-2 disabled:opacity-40 hover:-translate-y-1 transition-transform"
                    >
                      <img src={p.sprites?.frontAnimated || p.sprites?.frontStatic || p.sprites?.icon} className="pixelated mx-auto h-10 w-10 object-contain" style={{ imageRendering: "pixelated" }} />
                      <div className="font-pixel text-[8px] truncate text-pkmn-textCream">{p.displayName}</div>
                      <div className="text-[9px] font-pixel text-pkmn-gold">HP {p.currentHp}/{p.maxHp}</div>
                      {p.fainted && <div className="text-[9px] font-pixel text-pkmn-hpRed">FNT</div>}
                      {p.megaEvolved && <div className="text-[9px] font-pixel text-pkmn-gold">MEGA</div>}
                    </button>
                  ))}
                  <button onClick={() => setView("menu")} className="action-btn bg-gray-700 text-[10px] col-span-3">‹ Atrás</button>
                </motion.div>
              )}
              {(submittedAction || myActive.fainted) && (
                <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pixel-panel-light p-4 h-full flex items-center justify-center">
                  {myActive.fainted ? (
                    <div className="font-pixel text-pkmn-hpRed text-shadow-pixel text-center">
                      <div className="mb-2">¡{myActive.displayName} se ha debilitado!</div>
                      <button onClick={() => setView("switch")} className="action-btn bg-gradient-to-b from-emerald-400 to-green-600 text-[11px] mt-2">Cambiar Pokémon</button>
                    </div>
                  ) : (
                    <div className="font-pixel text-pkmn-gold text-shadow-pixel animate-blink">ESPERANDO AL RIVAL...</div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
