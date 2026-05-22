import { motion, AnimatePresence } from "framer-motion";
import { forwardRef, useEffect, useState } from "react";

type Props = {
  src: string;
  alt: string;
  side: "player" | "enemy";
  fainted?: boolean;
  shake?: number;
  flash?: number;
  hidden?: boolean;
};

export const PokemonSprite = forwardRef<HTMLDivElement, Props>(function PokemonSprite(
  { src, alt, side, fainted, shake = 0, flash = 0, hidden },
  ref
) {
  const player = side === "player";

  // Flash is a transient effect: when `flash` prop changes (new timestamp),
  // trigger a quick brightness pulse that auto-resets to normal.
  const [flashing, setFlashing] = useState(false);
  useEffect(() => {
    if (!flash) return;
    setFlashing(true);
    const t = setTimeout(() => setFlashing(false), 220);
    return () => clearTimeout(t);
  }, [flash]);

  return (
    <div ref={ref} className="relative">
      {/* shadow */}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-0 w-40 h-5 rounded-[50%] bg-black/40 blur-sm" />
      <AnimatePresence>
        {!hidden && (
          <motion.img
            key={src}
            src={src}
            alt={alt}
            initial={{ opacity: 0, y: -20 }}
            animate={{
              opacity: fainted ? 0 : 1,
              y: fainted ? 60 : 0,
              x: shake ? [0, -8, 8, -6, 6, 0] : 0,
              filter: flashing
                ? ["brightness(4) saturate(0)", "brightness(1) saturate(1)"]
                : "brightness(1) saturate(1)",
            }}
            exit={{ opacity: 0, y: 40 }}
            transition={{
              duration: shake ? 0.4 : 0.5,
              filter: { duration: 0.22, times: [0, 1] },
            }}
            className="pixelated relative"
            style={{
              width: player ? 220 : 180,
              height: player ? 220 : 180,
              imageRendering: "pixelated",
              objectFit: "contain",
              transform: `scale(${player ? 2 : 1.6})`,
              transformOrigin: "bottom center",
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
});
