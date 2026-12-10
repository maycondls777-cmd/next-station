// Ícones da NextSampa no estilo "vidro": bloco azul-marinho com brilho,
// borda azul e símbolo em gradiente. Só existem ícones para funções que o
// site tem de verdade.

export type FeatureIconName = "status" | "map" | "live" | "ratings" | "history" | "transfer" | "nearby";

export function FeatureIcon({ name, className = "size-14" }: { name: FeatureIconName; className?: string }) {
  const id = `fi-${name}`;
  return (
    <span
      className={`relative grid shrink-0 place-items-center rounded-2xl border border-brand/40 bg-gradient-to-b from-[#16306b] to-[#08132e] shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_8px_24px_-8px_var(--brand-glow)] ${className}`}
      aria-hidden="true"
    >
      <span className="pointer-events-none absolute inset-x-1.5 top-1 h-1/3 rounded-t-xl bg-gradient-to-b from-white/15 to-transparent" />
      <svg viewBox="0 0 48 48" className="tilt-pop relative size-[66%] drop-shadow-[0_0_6px_rgb(47_123_255/0.7)]">
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="6" y1="4" x2="42" y2="44">
            <stop offset="0" stopColor="#bcd6ff" />
            <stop offset="0.45" stopColor="#4d8dff" />
            <stop offset="1" stopColor="#1550e8" />
          </linearGradient>
        </defs>
        <g fill="none" stroke={`url(#${id})`} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          {GLYPHS[name]}
        </g>
      </svg>
    </span>
  );
}

const GLYPHS: Record<FeatureIconName, React.ReactNode> = {
  // trem de frente, com farol aceso
  status: (
    <>
      <rect x="11" y="7" width="26" height="28" rx="7" />
      <path d="M11 22h26M17 41l4-6M31 41l-4-6" />
      <circle cx="18" cy="28.5" r="1.6" fill="#bcd6ff" stroke="none" />
      <circle cx="30" cy="28.5" r="1.6" fill="#bcd6ff" stroke="none" />
      <path d="M18 12.5h12" />
    </>
  ),
  // duas linhas que se cruzam numa integração
  map: (
    <>
      <path d="M5 14c10 0 12 10 19 10s9-10 19-10" />
      <path d="M24 5v38" />
      <circle cx="24" cy="24" r="5.5" fill="#08132e" />
    </>
  ),
  // relógio com rastro de velocidade
  live: (
    <>
      <circle cx="28" cy="24" r="14" />
      <path d="M28 16v8l5 3M4 18h7M2 24h8M4 30h7" />
    </>
  ),
  // balão de conversa com estrela: avaliação dos passageiros
  ratings: (
    <>
      <path d="M8 10h32a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H22l-9 7v-7H8a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z" />
      <path d="M24 15.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z" strokeWidth="2.4" />
    </>
  ),
  // barras com tendência
  history: (
    <>
      <path d="M10 40V28M20 40V20M30 40V24M40 40V10" />
      <path d="M6 30c8-2 14-10 22-12s10-6 16-10" strokeWidth="2.4" />
    </>
  ),
  // baldeação: setas em sentidos opostos
  transfer: (
    <>
      <path d="M8 18h28l-7-7M40 30H12l7 7" />
    </>
  ),
  // alfinete de localização
  nearby: (
    <>
      <path d="M24 43s13-12.5 13-23a13 13 0 0 0-26 0c0 10.5 13 23 13 23z" />
      <circle cx="24" cy="20" r="4.5" />
    </>
  ),
};
