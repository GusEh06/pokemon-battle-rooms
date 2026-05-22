export function BattleLog({ entries }: { entries: string[] }) {
  return (
    <div className="pixel-panel p-3 max-h-40 overflow-y-auto text-[14px] font-pixelText">
      {entries.slice(-12).map((e, i) => (
        <div key={i} className="text-pkmn-textCream/90 leading-tight">› {e}</div>
      ))}
    </div>
  );
}
