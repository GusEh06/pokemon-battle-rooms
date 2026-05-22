import { Pokeball } from "../ui/Pokeball";
import { HpBar } from "./HpBar";

type Props = {
  pokemon: any;
  side: "player" | "enemy";
  showHpNumbers?: boolean;
};

const STATUS_COLOR: Record<string, string> = {
  poison: "bg-type-poison",
  burn: "bg-type-fire",
  paralysis: "bg-type-electric",
  sleep: "bg-gray-400",
  freeze: "bg-type-ice",
  confusion: "bg-type-psychic",
};

const STATUS_ABBR: Record<string, string> = {
  poison: "PSN", burn: "BRN", paralysis: "PAR", sleep: "SLP", freeze: "FRZ", confusion: "CNF",
};

export function NameplateCard({ pokemon, side, showHpNumbers = true }: Props) {
  const mirror = side === "enemy";
  return (
    <div className={`nameplate ${mirror ? "nameplate-mirrored" : ""} min-w-[300px]`}>
      <div className="flex items-center gap-2">
        <Pokeball className="w-4 h-4" />
        <span className="text-[14px] font-pixel uppercase tracking-wider text-shadow-pixel">{pokemon.displayName || pokemon.name}</span>
        <span className="ml-auto text-[12px] font-pixel text-shadow-pixel">Lv.{pokemon.level}</span>
      </div>
      <div className="flex items-center gap-2 mt-1.5">
        <span className="text-[10px] font-pixel text-pkmn-gold text-shadow-pixel">HP</span>
        <div className="flex-1"><HpBar current={pokemon.currentHp} max={pokemon.maxHp} /></div>
      </div>
      {showHpNumbers && (
        <div className="text-right text-[12px] font-pixel mt-1 text-shadow-pixel">
          {pokemon.currentHp}/{pokemon.maxHp}
        </div>
      )}
      {pokemon.status && (
        <div className={`absolute -top-2 ${mirror ? "left-2" : "right-8"} ${STATUS_COLOR[pokemon.status.type]} border-2 border-black px-1.5 py-0.5 text-[10px] font-pixel text-white text-shadow-pixel rounded`}>
          {STATUS_ABBR[pokemon.status.type]}
        </div>
      )}
    </div>
  );
}
