const COLORS: Record<string, string> = {
  normal: "bg-type-normal", fire: "bg-type-fire", water: "bg-type-water",
  electric: "bg-type-electric", grass: "bg-type-grass", ice: "bg-type-ice",
  fighting: "bg-type-fighting", poison: "bg-type-poison", ground: "bg-type-ground",
  flying: "bg-type-flying", psychic: "bg-type-psychic", bug: "bg-type-bug",
  rock: "bg-type-rock", ghost: "bg-type-ghost", dragon: "bg-type-dragon",
  dark: "bg-type-dark", steel: "bg-type-steel", fairy: "bg-type-fairy",
};

export const typeColor = (type: string) => COLORS[type] || "bg-gray-500";

export function TypeBadge({ type, size = "md" }: { type: string; size?: "sm" | "md" }) {
  const sz = size === "sm" ? "text-[9px] px-1.5 py-0.5" : "text-[10px] px-2 py-1";
  return (
    <span
      className={`${typeColor(type)} ${sz} font-pixel uppercase tracking-wider text-white border-2 border-black rounded shadow-pixelInset text-shadow-pixel inline-block`}
      style={{ textShadow: "1px 1px 0 rgba(0,0,0,0.6)" }}
    >
      {type}
    </span>
  );
}
