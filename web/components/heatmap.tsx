import { formatDuration, formatPercent } from "@/lib/format";
import type { HeatmapCell } from "@/lib/types";

// Mapa de calor dia da semana × hora: fração do tempo de serviço observado
// em que a linha esteve com falha. Uma cor (azul), do claro (pouca falha)
// ao escuro (muita). Hachurado = sem leitura; cinza = fora do horário.

const DAYS = [
  { dow: 1, label: "Seg" },
  { dow: 2, label: "Ter" },
  { dow: 3, label: "Qua" },
  { dow: 4, label: "Qui" },
  { dow: 5, label: "Sex" },
  { dow: 6, label: "Sáb" },
  { dow: 0, label: "Dom" },
];

const BINS = [
  { max: 0, fill: "var(--seq-0)", label: "0%" },
  { max: 0.02, fill: "var(--seq-1)", label: "até 2%" },
  { max: 0.05, fill: "var(--seq-2)", label: "2–5%" },
  { max: 0.1, fill: "var(--seq-3)", label: "5–10%" },
  { max: 0.25, fill: "var(--seq-4)", label: "10–25%" },
  { max: Infinity, fill: "var(--seq-5)", label: "mais de 25%" },
];

const binFor = (ratio: number) => BINS.find((b) => ratio <= b.max)!;

export function Heatmap({ cells, days }: { cells: HeatmapCell[]; days: number }) {
  const byKey = new Map(cells.map((c) => [`${c.day_of_week}-${c.hour}`, c]));

  return (
    <figure>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[560px] table-fixed border-separate border-spacing-[2px] text-[11px] text-ink-2">
          <caption className="sr-only">
            Fração do tempo com falha por dia da semana e hora, últimos {days} dias
          </caption>
          <thead>
            <tr>
              <th className="w-9" />
              {Array.from({ length: 24 }, (_, h) => (
                <th key={h} scope="col" className="font-normal tabular-nums">
                  {h % 3 === 0 ? `${h}h` : <span className="sr-only">{h}h</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map(({ dow, label }) => (
              <tr key={dow}>
                <th scope="row" className="pr-1 text-left font-normal">
                  {label}
                </th>
                {Array.from({ length: 24 }, (_, h) => {
                  const c = byKey.get(`${dow}-${h}`);
                  let style: React.CSSProperties | undefined;
                  let className = "h-6 rounded-[3px]";
                  let title: string;
                  if (!c || c.observed_seconds === 0) {
                    className += " no-data";
                    title = `${label} ${h}h: sem leitura`;
                  } else if (c.service_seconds === 0) {
                    style = { backgroundColor: "var(--muted)" };
                    title = `${label} ${h}h: fora do horário de operação`;
                  } else {
                    const ratio = c.disrupted_seconds / c.service_seconds;
                    style = { backgroundColor: binFor(ratio).fill };
                    title = `${label} ${h}h: ${formatPercent(ratio)} do tempo com falha (${formatDuration(
                      c.disrupted_seconds,
                    )} de ${formatDuration(c.service_seconds)} observados)`;
                  }
                  return <td key={h} className={className} style={style} title={title} aria-label={title} />;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
        <span>Tempo com falha:</span>
        {BINS.map((b) => (
          <span key={b.label} className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-[2px] border border-rule" style={{ backgroundColor: b.fill }} />
            {b.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-[2px]" style={{ backgroundColor: "var(--muted)" }} />
          fora do horário
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="no-data inline-block size-2.5 rounded-[2px] border border-rule" />
          sem leitura
        </span>
      </figcaption>
    </figure>
  );
}
