import { inkFor, type NetworkLine } from "@/lib/network";

/** Legenda sobre o mapa: símbolos e linhas. */
export function LineLegend({ lines, compact }: { lines: NetworkLine[]; compact?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-start">
      <div className="pointer-events-auto max-w-full rounded-lg border border-[#e2e2de] bg-white/95 px-3 py-2 text-[#191919] backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#5f5f5c]">
          <span className="inline-flex items-center gap-1.5">
            <svg width="12" height="12" aria-hidden="true">
              <circle cx="6" cy="6" r="3.2" fill="#fff" stroke="#5f5f5c" strokeWidth="1.5" />
            </svg>
            Estação
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="14" height="14" aria-hidden="true">
              <circle cx="7" cy="7" r="5.2" fill="#fff" stroke="#191919" strokeWidth="1.75" />
            </svg>
            Integração
          </span>
          {!compact && <span className="hidden md:inline">Diagrama esquemático: posições aproximadas, sem escala</span>}
        </div>
        {!compact && (
          <ul className="mt-2 hidden flex-wrap gap-1 sm:flex" aria-label="Linhas no mapa">
            {lines.map((l) => (
              <li
                key={l.id}
                className="grid h-5 min-w-5 place-items-center rounded px-1 text-[10px] font-semibold tabular-nums"
                style={{ backgroundColor: l.color, color: inkFor(l.color) }}
                title={`Linha ${l.id} – ${l.name}`}
              >
                {l.id}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
