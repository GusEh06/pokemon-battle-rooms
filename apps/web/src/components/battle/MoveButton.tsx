import { typeColor } from "./TypeBadge";

const ICON: Record<string, string> = {
  physical: "💥",
  special: "✨",
  status: "🌀",
};

type Props = {
  move: any;
  onClick?: () => void;
  disabled?: boolean;
};

export function MoveButton({ move, onClick, disabled }: Props) {
  const bg = typeColor(move.type);
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`move-btn ${bg} disabled:opacity-50 disabled:cursor-not-allowed w-full`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] uppercase tracking-wider text-shadow-pixel leading-tight">
          {move.displayName || move.name}
        </span>
      </div>
      <div className="flex items-center justify-between mt-2 text-[10px]">
        <span className="text-shadow-pixel opacity-90">{ICON[move.damageClass] || "•"} {move.type}</span>
        <span className="text-shadow-pixel">PP {move.ppCurrent}/{move.ppMax}</span>
      </div>
    </button>
  );
}
