// Peças do visual "passagem" das rotas: a faixa origem ●- - -trem- - -● destino
// e o trem de perfil no meio. Só apresentação.

/** Trem de perfil, pequeno, frente para a direita. */
export function TrainGlyph({ className = "h-3.5 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 14" className={className} aria-hidden="true">
      <path d="M1 2.5h28c6 0 11 3.2 13 7.5v2H1z" fill="currentColor" />
      <rect x="4" y="4.5" width="4" height="3" rx=".6" fill="var(--surface)" />
      <rect x="10.5" y="4.5" width="4" height="3" rx=".6" fill="var(--surface)" />
      <rect x="17" y="4.5" width="4" height="3" rx=".6" fill="var(--surface)" />
      <path d="M30 4.5h3.5c2.2.6 4 1.8 5 3h-8.5z" fill="var(--surface)" />
      <rect x="1" y="10" width="41" height="1.2" fill="var(--brand-2)" />
    </svg>
  );
}

/**
 * Origem e destino nas pontas, linha tracejada com o trem no meio e uma
 * legenda embaixo (tempo, baldeações). `size="lg"` para o cabeçalho da passagem.
 */
export function RouteStrip({
  from,
  to,
  caption,
  sub,
  size = "md",
}: {
  from: string;
  to: string;
  caption?: string;
  sub?: string;
  size?: "md" | "lg";
}) {
  const lg = size === "lg";
  return (
    <div className="min-w-0">
      <div className="flex items-end justify-between gap-3">
        <span className={`min-w-0 truncate font-bold tracking-tight text-strong ${lg ? "text-lg" : "text-sm"}`}>{from}</span>
        <span className={`min-w-0 truncate text-right font-bold tracking-tight text-strong ${lg ? "text-lg" : "text-sm"}`}>{to}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-2" aria-hidden="true">
        <span className="size-2.5 shrink-0 rounded-full border-2 border-brand-2 bg-surface" />
        <span className="h-px flex-1 border-t border-dashed border-ink-2/50" />
        <TrainGlyph className={`${lg ? "h-4" : "h-3"} w-auto shrink-0 text-strong`} />
        <span className="h-px flex-1 border-t border-dashed border-ink-2/50" />
        <span className="size-2.5 shrink-0 rounded-full bg-brand-2 ring-2 ring-brand-2/30" />
      </div>
      {(caption || sub) && (
        <div className="mt-1 text-center leading-tight">
          {caption && <span className={`block font-semibold tabular-nums text-brand-2 ${lg ? "text-sm" : "text-xs"}`}>{caption}</span>}
          {sub && <span className="block text-[11px] text-ink-2">{sub}</span>}
        </div>
      )}
    </div>
  );
}

export const transfersLabel = (n: number) => (n === 0 ? "sem baldeação" : n === 1 ? "1 baldeação" : `${n} baldeações`);
