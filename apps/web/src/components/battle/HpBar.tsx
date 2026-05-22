export function HpBar({ current, max, animated = true }: { current: number; max: number; animated?: boolean }) {
  const pct = Math.max(0, Math.min(100, (current / max) * 100));
  const color =
    pct > 50
      ? "linear-gradient(180deg,#7af09b 0%,#54e07a 60%,#2ea14a 100%)"
      : pct > 20
      ? "linear-gradient(180deg,#ffe97a 0%,#f6d24a 60%,#bc8e10 100%)"
      : "linear-gradient(180deg,#ff8a8a 0%,#e54848 60%,#992828 100%)";
  return (
    <div className="hp-bar">
      <div
        className={pct <= 20 ? "hp-fill animate-blink" : "hp-fill"}
        style={{
          width: `${pct}%`,
          background: color,
          transition: animated ? "width 700ms cubic-bezier(.5,.05,.2,.95), background 200ms" : "none",
        }}
      />
    </div>
  );
}
