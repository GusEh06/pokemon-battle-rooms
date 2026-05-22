import { useEffect, useState } from "react";

type Props = {
  result: "red" | "master";
  myName: string;
  opponentName: string;
  amIFirst: boolean;
  /** Which side (red/master) belongs to ME. The OTHER one belongs to opponent. */
  mySide?: "red" | "master";
  onDone?: () => void;
};

/**
 * Animated coin flip with clear labels.
 *
 * Flow:
 *  - 0s    "Sorteando..." with countdown 3 → 2 → 1
 *  - 2.5s  one ball lands in center (the winner), the other fades to side
 *  - 4s    big "¡{NAME} elige primero!" message
 *  - 5.5s  onDone fires (parent transitions)
 */
export function CoinFlip({ result, myName, opponentName, amIFirst, mySide = "red", onDone }: Props) {
  const [stage, setStage] = useState<"intro" | "spinning" | "settled">("intro");
  const [count, setCount] = useState(3);

  useEffect(() => {
    // 0 → 0.6s intro labels visible
    const t1 = setTimeout(() => setStage("spinning"), 600);
    // countdown ticks
    const c1 = setTimeout(() => setCount(2), 900);
    const c2 = setTimeout(() => setCount(1), 1600);
    const c3 = setTimeout(() => setCount(0), 2300);
    // settle
    const t2 = setTimeout(() => setStage("settled"), 2600);
    // done
    const t3 = setTimeout(() => onDone?.(), 5500);
    return () => {
      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
      clearTimeout(c1); clearTimeout(c2); clearTimeout(c3);
    };
  }, [onDone]);

  const otherSide: "red" | "master" = mySide === "red" ? "master" : "red";
  // Winner side is `result`; map to whose label
  const winnerLabel = result === mySide ? myName : opponentName;
  const myWon = result === mySide;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90">
      <div className="font-pixel text-pkmn-gold text-shadow-pixel mb-2 text-center text-base tracking-widest">
        SORTEO INICIAL
      </div>
      <div className="font-pixelText text-pkmn-textCream/80 text-xl mb-10 text-center max-w-md px-4">
        El ganador del sorteo elige primero en cada fase
      </div>

      {/* Coins row with labels above */}
      <div className="flex items-end justify-center gap-16 mb-10">
        <CoinColumn
          label={mySide === "red" ? myName : opponentName}
          sublabel={mySide === "red" ? "(TÚ)" : "RIVAL"}
          variant="red"
          stage={stage}
          spinDirection="left"
          isWinner={result === "red"}
          highlight={mySide === "red"}
        />
        <div className="font-pixel text-pkmn-gold text-2xl pb-20 text-shadow-pixel">VS</div>
        <CoinColumn
          label={mySide === "master" ? myName : opponentName}
          sublabel={mySide === "master" ? "(TÚ)" : "RIVAL"}
          variant="master"
          stage={stage}
          spinDirection="right"
          isWinner={result === "master"}
          highlight={mySide === "master"}
        />
      </div>

      {/* Countdown / Result message */}
      <div className="h-24 flex items-center justify-center">
        {stage === "spinning" && count > 0 && (
          <div
            key={count}
            className="font-pixel text-pkmn-gold text-shadow-pixel text-5xl animate-coin-count"
          >
            {count}
          </div>
        )}
        {stage === "settled" && (
          <div className="text-center animate-coin-result">
            <div
              className={`font-pixel text-shadow-pixel text-2xl mb-3 ${
                myWon ? "text-pkmn-hpGreen" : "text-pkmn-hpRed"
              }`}
            >
              {myWon ? "¡GANASTE EL SORTEO!" : "EL RIVAL GANÓ EL SORTEO"}
            </div>
            <div className="font-pixelText text-pkmn-textCream text-2xl">
              {winnerLabel} elige primero
            </div>
            <div className="font-pixel text-pkmn-gold/70 text-[10px] mt-4 animate-blink">
              PREPARANDO DRAFT...
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CoinColumn({
  label,
  sublabel,
  variant,
  stage,
  spinDirection,
  isWinner,
  highlight,
}: {
  label: string;
  sublabel: string;
  variant: "red" | "master";
  stage: "intro" | "spinning" | "settled";
  spinDirection: "left" | "right";
  isWinner: boolean;
  highlight: boolean;
}) {
  const spinClass = spinDirection === "left" ? "animate-coin-spin-left" : "animate-coin-spin-right";
  const settleClass = isWinner ? "scale-125 -translate-y-2" : "opacity-30 grayscale scale-75";

  return (
    <div className="flex flex-col items-center">
      <div
        className={`font-pixel text-[11px] text-shadow-pixel mb-1 ${
          highlight ? "text-pkmn-gold" : "text-pkmn-textCream"
        }`}
      >
        {label.toUpperCase()}
      </div>
      <div
        className={`font-pixel text-[8px] mb-3 ${
          highlight ? "text-pkmn-gold/80" : "text-pkmn-textCream/60"
        }`}
      >
        {sublabel}
      </div>
      <div className="relative h-32 w-32 flex items-center justify-center">
        <div
          className={`transition-all duration-700 ease-out ${
            stage === "intro" ? "" : stage === "spinning" ? spinClass : settleClass
          }`}
        >
          <PokeballSvg variant={variant} />
        </div>
        {stage === "settled" && isWinner && (
          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 font-pixel text-pkmn-gold text-shadow-pixel text-[10px] animate-blink">
            ▲
          </div>
        )}
      </div>
    </div>
  );
}

function PokeballSvg({ variant }: { variant: "red" | "master" }) {
  const topColor = variant === "red" ? "#e54848" : "#7e3ab5";
  return (
    <svg viewBox="0 0 64 64" className="w-32 h-32" style={{ imageRendering: "pixelated" }}>
      <circle cx="32" cy="32" r="28" fill="#fff" stroke="#000" strokeWidth="3" />
      <path d="M4 32 a28 28 0 0 1 56 0 z" fill={topColor} stroke="#000" strokeWidth="3" />
      {variant === "master" && (
        <>
          <text
            x="32" y="22" textAnchor="middle"
            fontFamily="monospace" fontWeight="bold" fontSize="14"
            fill="#fff" stroke="#000" strokeWidth="0.5"
          >
            M
          </text>
          <circle cx="20" cy="14" r="2.5" fill="#ff6dd9" stroke="#000" strokeWidth="1" />
          <circle cx="44" cy="14" r="2.5" fill="#ff6dd9" stroke="#000" strokeWidth="1" />
        </>
      )}
      <rect x="4" y="30" width="56" height="4" fill="#000" />
      <circle cx="32" cy="32" r="8" fill="#fff" stroke="#000" strokeWidth="3" />
      <circle cx="32" cy="32" r="3" fill="#cfcfcf" stroke="#000" strokeWidth="1" />
    </svg>
  );
}
