/** Legenda sobre o mapa: só os símbolos (as linhas estão listadas ao lado). */
export function LineLegend({ compact, trains, health }: { compact?: boolean; trains?: boolean; health?: boolean }) {
  // No celular deixa livre a faixa da direita, onde ficam os botões Apoiar e Reportar.
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-4.75rem)] lg:max-w-[calc(100%-1.5rem)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-rule bg-surface-1/70 px-3 py-1.5 text-[11px] text-ink-2 backdrop-blur-md backdrop-saturate-150">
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
        {health && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <svg width="12" height="12" aria-hidden="true">
                <circle cx="6" cy="6" r="4" fill="#2fd06a" stroke="#060d22" strokeWidth="1.25" />
              </svg>
              Funcionando
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="12" height="12" aria-hidden="true">
                <circle cx="6" cy="6" r="4" fill="#ff5c5f" stroke="#060d22" strokeWidth="1.25" />
              </svg>
              Com problema
            </span>
          </>
        )}
        {trains && (
          <span className="inline-flex items-center gap-1.5">
            <svg width="22" height="8" viewBox="0 0 22 8" aria-hidden="true">
              <path d="M1 1.5H6V6.5H1Z M8 1.5H13V6.5H8Z M15 1.5H19Q21 2 21 5V6.5H15Z" fill="#0d1836" stroke="#fff" strokeWidth="1" />
            </svg>
            {compact ? "Trens ilustrativos" : "Trens ilustrativos, não a posição real"}
          </span>
        )}
      </div>
    </div>
  );
}
