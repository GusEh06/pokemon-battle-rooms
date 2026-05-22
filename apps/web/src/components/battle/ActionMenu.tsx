type Props = { onSelect: (k: "fight" | "bag" | "pokemon" | "run") => void; disabled?: boolean };

export function ActionMenu({ onSelect, disabled }: Props) {
  const btn = (label: string, color: string, k: any) => (
    <button
      disabled={disabled}
      onClick={() => onSelect(k)}
      className={`action-btn ${color} disabled:opacity-50 disabled:cursor-not-allowed text-[14px] uppercase tracking-wider`}
    >
      {label}
    </button>
  );
  return (
    <div className="grid grid-cols-4 gap-2">
      {btn("Fight", "bg-gradient-to-b from-orange-400 to-red-600", "fight")}
      {btn("Bag", "bg-gradient-to-b from-sky-400 to-blue-600", "bag")}
      {btn("Pokémon", "bg-gradient-to-b from-emerald-400 to-green-600", "pokemon")}
      {btn("Run", "bg-gradient-to-b from-gray-400 to-gray-600", "run")}
    </div>
  );
}
