// Marca NextSampa: o "N" com o nó de estação, vetorizado a partir da logo
// oficial. As cores escuras do contorno assumem fundo azul-marinho.

export function LogoMark({ className = "h-7 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 84" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ns-mark-blue" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1550e8" />
          <stop offset="1" stopColor="#2f7bff" />
        </linearGradient>
        <clipPath id="ns-mark-clip">
          <rect width="120" height="84" />
        </clipPath>
      </defs>
      <g clipPath="url(#ns-mark-clip)">
        <path d="M79 58 L98 4 H115 L96 58 Z" fill="url(#ns-mark-blue)" />
        <path d="M26 96 L50 36 L84 78" fill="none" stroke="url(#ns-mark-blue)" strokeWidth="15" strokeLinejoin="round" />
        <path d="M3 96 L36 14 Q40 5 49 11 L92 56" fill="none" stroke="#050b1c" strokeWidth="25" strokeLinejoin="round" />
        <path d="M3 96 L36 14 Q40 5 49 11 L92 56" fill="none" stroke="#fff" strokeWidth="17" strokeLinejoin="round" />
        <circle cx="92" cy="56" r="13.5" fill="#050b1c" />
        <circle cx="92" cy="56" r="11" fill="#fff" />
        <circle cx="92" cy="56" r="7.5" fill="none" stroke="#1f6bff" strokeWidth="3" />
        <circle cx="92" cy="56" r="4.3" fill="#050b1c" />
      </g>
    </svg>
  );
}

export function Wordmark({ size = "md" }: { size?: "md" | "xl" }) {
  const xl = size === "xl";
  return (
    <span className={`inline-flex items-center ${xl ? "gap-3 sm:gap-4" : "gap-2.5"}`}>
      <LogoMark className={xl ? "h-10 w-auto sm:h-20" : "h-7 w-auto"} />
      <span className={`font-bold tracking-tight text-strong ${xl ? "text-[1.9rem] sm:text-6xl" : "text-lg"}`}>
        Nextsampa<span className={`text-brand-2 ${xl ? "" : "hidden sm:inline"}`}>.online</span>
      </span>
    </span>
  );
}
