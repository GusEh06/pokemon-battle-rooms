import { useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth, SignedIn, SignedOut, RedirectToSignIn } from "@clerk/clerk-react";
import { api } from "../lib/api";
import { getRoomIdentity, setRoomIdentity } from "../lib/identity";
import { audio, BGM } from "../lib/audio";
import { useBattleSocket } from "../hooks/useBattleSocket";
import { Pokeball } from "../components/ui/Pokeball";
import { AudioToggle } from "../components/ui/AudioToggle";
import { CoinFlip } from "../components/draft/CoinFlip";
import { DraftView } from "../components/draft/DraftView";

export default function Lobby() {
  return (
    <>
      <SignedIn><LobbyContent /></SignedIn>
      <SignedOut><RedirectToSignIn /></SignedOut>
    </>
  );
}

function LobbyContent() {
  const { code } = useParams({ from: "/lobby/$code" });
  const nav = useNavigate();
  const { userId } = useAuth();
  const [room, setRoom] = useState<any>(null);
  const [coinFlip, setCoinFlip] = useState<{ firstPlayerId: string; result: "red" | "master" } | null>(null);

  // playerId for WS = Clerk userId
  const playerId = userId || getRoomIdentity(code);

  useEffect(() => {
    if (userId) setRoomIdentity(code, userId);
  }, [userId, code]);

  // Lobby BGM — switches to draft theme when picking starts
  useEffect(() => {
    if (room?.status === "drafting") {
      audio.playBgm(BGM.draft, 0.35);
    } else {
      audio.playBgm(BGM.lobby, 0.35);
    }
  }, [room?.status]);

  const { send } = useBattleSocket(code, playerId, (msg) => {
    if (msg.type === "room:state") {
      setRoom(msg.room);
    } else if (msg.type === "coin:flip") {
      setCoinFlip({ firstPlayerId: msg.firstPlayerId, result: msg.result });
    } else if (msg.type === "draft:start") {
      setRoom(msg.room);
    } else if (msg.type === "draft:action") {
      setRoom((prev: any) => prev ? { ...prev, draft: msg.draft } : prev);
    } else if (msg.type === "draft:complete") {
      setRoom(msg.room);
    } else if (msg.type === "battle:start") {
      setRoom(msg.room);
      nav({ to: "/battle/$code", params: { code } });
    }
  });

  useEffect(() => {
    api.getRoom(code).then((r) => setRoom(r.room)).catch(() => {});
  }, [code]);

  if (!room || !playerId) {
    return <div className="min-h-screen flex items-center justify-center font-pixel text-pkmn-gold">Loading...</div>;
  }

  const me = room.players.find((p: any) => p.id === playerId);
  const other = room.players.find((p: any) => p.id !== playerId);
  const status = room.status;

  async function toggleReady() {
    if (!me) return;
    await api.setReady(code, !me.ready);
  }

  async function copy() {
    await navigator.clipboard.writeText(code);
  }

  const showCoinFlip = status === "coin_flip" && coinFlip;
  const showDraft = status === "drafting" && !!room.draft;
  const inLobbyView = !showCoinFlip && !showDraft;

  return (
    <div className="relative h-screen overflow-hidden flex flex-col">
      <div className="absolute inset-0 starfield" />
      <div className="absolute inset-0 bg-gradient-to-b from-pkmn-nightDeep via-pkmn-night to-[#1a1547]" />
      <div className={`relative z-10 flex flex-col flex-1 min-h-0 ${showDraft ? "max-w-[1600px] w-full mx-auto px-3 py-2" : "max-w-6xl mx-auto px-4 py-6 w-full"}`}>
        <div className={`flex items-center gap-3 ${showDraft ? "mb-2" : "mb-6"}`}>
          <Pokeball className="w-8 h-8" spinning />
          <h1 className="font-pixel text-pkmn-gold text-shadow-pixel">
            {showDraft ? "DRAFT" : "SALA DE ESPERA"}
          </h1>
          <div className="ml-auto"><AudioToggle /></div>
        </div>

        {inLobbyView && (
          <>
            <div className="pixel-panel-light p-6 mb-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <div className="font-pixel text-[11px] text-pkmn-gold mb-2">CÓDIGO</div>
                  <div className="font-pixel text-3xl tracking-[0.5em] text-white text-shadow-pixel">{code}</div>
                </div>
                <button onClick={copy} className="action-btn bg-gradient-to-b from-sky-400 to-blue-600">COPIAR</button>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4 mb-6">
              <PlayerCard player={me} self />
              <PlayerCard player={other} />
            </div>

            <div className="pixel-panel p-4 mb-4">
              <div className="font-pixelText text-pkmn-textCream text-lg leading-tight">
                Cuando ambos entrenadores estén <b className="text-pkmn-gold">LISTOS</b>, comenzará el sorteo
                (Pokéball vs Master Ball) para decidir quién elige primero. Luego inicia el
                <b className="text-pkmn-gold"> draft con baneos y picks alternados</b>: dos fases de baneos y dos de picks,
                <b> 35 segundos por turno</b>.
              </div>
            </div>

            <div className="flex gap-3 flex-wrap">
              <button
                onClick={toggleReady}
                disabled={!other}
                className={`action-btn ${me?.ready ? "bg-gradient-to-b from-yellow-400 to-yellow-600" : "bg-gradient-to-b from-orange-400 to-red-600"} disabled:opacity-50`}
              >
                {me?.ready ? "CANCELAR LISTO" : "ESTOY LISTO"}
              </button>
              {!other && (
                <div className="font-pixel text-[10px] text-pkmn-gold animate-blink self-center">
                  ESPERANDO RIVAL...
                </div>
              )}
            </div>
          </>
        )}

        {showCoinFlip && coinFlip && (
          <CoinFlip
            result={coinFlip.result}
            myName={me?.name || "TÚ"}
            opponentName={other?.name || "RIVAL"}
            amIFirst={coinFlip.firstPlayerId === playerId}
            mySide={room.players[0]?.id === playerId ? "red" : "master"}
          />
        )}

        {showDraft && (
          <div className="flex-1 min-h-0">
            <DraftView room={room} playerId={playerId} send={send} />
          </div>
        )}
      </div>
    </div>
  );
}

function PlayerCard({ player, self }: { player?: any; self?: boolean }) {
  if (!player) {
    return (
      <div className="pixel-panel p-4 min-h-[100px] flex items-center justify-center">
        <div className="font-pixel text-pkmn-gold animate-blink">ESPERANDO RIVAL...</div>
      </div>
    );
  }
  return (
    <div className="pixel-panel p-4 min-h-[100px]">
      <div className="flex items-center justify-between mb-2">
        <div className="font-pixel text-pkmn-gold text-shadow-pixel">{player.name}{self && " (TÚ)"}</div>
        <div className={`font-pixel text-[10px] px-2 py-1 border-2 border-black ${player.ready ? "bg-pkmn-hpGreen" : "bg-gray-500"}`}>
          {player.ready ? "LISTO" : "ESPERANDO"}
        </div>
      </div>
      <div className="font-pixelText text-pkmn-textCream/70 text-base">
        {player.connected ? "Conectado" : "Desconectado"}
      </div>
    </div>
  );
}
