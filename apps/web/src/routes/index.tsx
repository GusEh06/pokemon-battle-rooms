import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useUser, UserButton, SignedIn, SignedOut, RedirectToSignIn } from "@clerk/clerk-react";
import { api } from "../lib/api";
import { setRoomIdentity } from "../lib/identity";
import { audio, BGM } from "../lib/audio";
import { Pokeball } from "../components/ui/Pokeball";
import { AudioToggle } from "../components/ui/AudioToggle";
import homeVideo from "../assets/video_home.mp4";

export default function Home() {
  return (
    <>
      <SignedIn>
        <HomeContent />
      </SignedIn>
      <SignedOut>
        <RedirectToSignIn />
      </SignedOut>
    </>
  );
}

function HomeContent() {
  const nav = useNavigate();
  const { user } = useUser();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Derive trainer name from Clerk profile
  const trainerName = user?.username || user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split("@")[0] || "Trainer";

  // Start home BGM
  useEffect(() => {
    audio.playBgm(BGM.home, 0.35);
    return () => {};
  }, []);

  async function create() {
    setBusy(true); setErr(null);
    try {
      const r = await api.createRoom(trainerName.slice(0, 16));
      setRoomIdentity(r.code, r.playerId);
      nav({ to: "/lobby/$code", params: { code: r.code } });
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  async function join() {
    setBusy(true); setErr(null);
    try {
      const r = await api.joinRoom(code.toUpperCase(), trainerName.slice(0, 16));
      setRoomIdentity(r.code, r.playerId);
      nav({ to: "/lobby/$code", params: { code: r.code } });
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background video loop */}
      <video
        src={homeVideo}
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0"
      />
      {/* Dark overlay so UI stays readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/55 to-black/75 z-0" />
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4 py-10">

        {/* User button + mute toggle top-right */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <AudioToggle />
          <UserButton
            appearance={{
              elements: {
                avatarBox: "w-10 h-10 border-2 border-pkmn-gold",
                userButtonPopoverCard: "pixel-panel-light border-0",
                userButtonPopoverActionButton: "font-pixel text-[9px] text-pkmn-textCream hover:text-pkmn-gold",
                userButtonPopoverActionButtonText: "font-pixel text-[9px]",
              },
            }}
          />
        </div>

        {/* Title */}
        <div className="flex items-center gap-4 mb-4 animate-floaty">
          <Pokeball className="w-14 h-14" spinning />
          <h1 className="font-pixel text-2xl md:text-4xl text-pkmn-gold text-shadow-pixel tracking-wider">POKÉMON</h1>
          <Pokeball className="w-14 h-14" spinning />
        </div>
        <h2 className="font-pixel text-lg md:text-2xl text-white text-shadow-pixel mb-3 tracking-widest">BATTLE ROOMS</h2>

        {/* Trainer greeting */}
        <div className="font-pixel text-[11px] text-pkmn-textCream/70 mb-10 tracking-widest">
          BIENVENIDO, <span className="text-pkmn-gold">{trainerName.toUpperCase()}</span>
        </div>

        {/* Action cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full max-w-lg">
          {/* CREATE */}
          <button
            onClick={create}
            disabled={busy}
            className="pixel-panel-light p-8 flex flex-col items-center gap-4 hover:-translate-y-1 transition-transform disabled:opacity-50 cursor-pointer"
          >
            <div className="font-pixel text-pkmn-gold text-shadow-pixel text-[15px]">CREAR SALA</div>
            <div className="font-pixelText text-pkmn-textCream/60 text-sm text-center">
              Abrí una sala nueva e invitá a un rival
            </div>
          </button>

          {/* JOIN */}
          <div className="pixel-panel-light p-8 flex flex-col items-center gap-4">
            <div className="font-pixel text-pkmn-gold text-shadow-pixel text-[15px]">UNIRSE</div>
            <input
              value={code}
              maxLength={6}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
              placeholder="ABC123"
              className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixel text-xl tracking-[0.5em] text-center outline-none text-pkmn-textCream focus:border-pkmn-gold"
            />
            <button
              onClick={join}
              disabled={busy || code.length !== 6}
              className="action-btn w-full bg-gradient-to-b from-emerald-400 to-green-600 disabled:opacity-50"
            >
              {busy ? "..." : "ENTRAR"}
            </button>
          </div>
        </div>

        {err && <div className="font-pixelText text-pkmn-hpRed text-center mt-4">! {err}</div>}

        <div className="mt-8 flex gap-4">
          <Link to="/pokedex" className="font-pixel text-[11px] text-pkmn-gold hover:text-white transition-colors">› POKÉDEX</Link>
        </div>
      </div>
    </div>
  );
}
