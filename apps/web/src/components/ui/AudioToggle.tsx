import { useState } from "react";
import { audio } from "../../lib/audio";

export function AudioToggle({ className = "" }: { className?: string }) {
  const [muted, setMuted] = useState(audio.muted);

  function toggle() {
    const next = audio.toggleMute();
    setMuted(next);
  }

  return (
    <button
      onClick={toggle}
      title={muted ? "Activar sonido" : "Silenciar"}
      className={`font-pixel text-[11px] px-2 py-1 border-2 border-black transition-all ${
        muted
          ? "bg-gray-600 text-gray-300 hover:border-gray-400"
          : "bg-pkmn-frame text-pkmn-gold hover:border-pkmn-gold"
      } ${className}`}
      style={{ letterSpacing: "0.05em" }}
    >
      {muted ? "♪ OFF" : "♪ ON"}
    </button>
  );
}
