import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Pokeball } from "../components/ui/Pokeball";

export default function ShopSuccess() {
  const nav = useNavigate();
  useEffect(() => {
    // Auto-redirect to pokédex with success flag after a moment
    const t = setTimeout(() => {
      nav({ to: "/pokedex", search: { success: "1" } as any });
    }, 2200);
    return () => clearTimeout(t);
  }, [nav]);

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4">
      <div className="absolute inset-0 starfield" />
      <div className="absolute inset-0 bg-gradient-to-b from-pkmn-nightDeep via-pkmn-night to-[#1a1547]" />

      <div className="relative z-10 flex flex-col items-center gap-6 text-center">
        <div className="flex items-center gap-4 animate-floaty">
          <Pokeball className="w-12 h-12" spinning />
        </div>
        <div className="pixel-panel-light p-8 max-w-sm">
          <div className="font-pixel text-pkmn-hpGreen text-shadow-pixel text-lg mb-4">
            ¡COMPRA EXITOSA!
          </div>
          <div className="font-pixelText text-pkmn-textCream text-base mb-6 leading-relaxed">
            Tu Pokémon ha sido desbloqueado.<br />
            Ya puedes usarlo en tu próximo combate.
          </div>
          <div className="font-pixel text-pkmn-gold/70 text-[9px] mb-4 animate-blink">
            REDIRIGIENDO A LA POKÉDEX...
          </div>
          <Link
            to="/pokedex"
            className="action-btn bg-gradient-to-b from-emerald-400 to-green-600 inline-block text-[11px]"
          >
            IR YA
          </Link>
        </div>
      </div>
    </div>
  );
}
