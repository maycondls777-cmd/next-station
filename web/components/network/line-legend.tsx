/** Legenda sobre o mapa: só os símbolos (as linhas estão listadas ao lado). */
export function LineLegend({ compact }: { compact?: boolean }) {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-rule bg-surface-1/90 px-3 py-1.5 text-[11px] text-ink-2 backdrop-blur">
        <span className="inline-flex items-center gap-1.5">
          <svg width="12" height="12" aria-hidden="true">
            <circle cx="6" cy="6" r="3" fill="#060d22" stroke="#fff" strokeWidth="1.25" />
          </svg>
          Estação
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="14" height="14" aria-hidden="true">
            <circle cx="7" cy="7" r="5" fill="#fff" stroke="#060d22" strokeWidth="2" />
          </svg>
          Integração
        </span>
        {!compact && <span className="hidden md:inline">Diagrama esquemático, sem escala</span>}
      </div>
    </div>
  );
}
