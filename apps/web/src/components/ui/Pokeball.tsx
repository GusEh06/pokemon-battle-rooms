export function Pokeball({ className = "w-5 h-5", spinning = false }: { className?: string; spinning?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={`${className} ${spinning ? "animate-spinSlow" : ""}`} aria-hidden>
      <circle cx="16" cy="16" r="14" fill="#fff" stroke="#000" strokeWidth="2" />
      <path d="M2 16 a14 14 0 0 1 28 0 z" fill="#e54848" stroke="#000" strokeWidth="2" />
      <rect x="2" y="15" width="28" height="2" fill="#000" />
      <circle cx="16" cy="16" r="4" fill="#fff" stroke="#000" strokeWidth="2" />
      <circle cx="16" cy="16" r="1.5" fill="#cfcfcf" />
    </svg>
  );
}
