"use client";

import { useEffect, useMemo, useState } from "react";
import { formatDuration, formatPercent } from "@/lib/format";
import {
  FAIL_BINS,
  HEATMAP_DAYS_ORDER,
  cellState,
  dayLabel,
  hourRange,
  peakHour,
  summarize,
  type CellState,
} from "@/lib/heatmap";
import { saoPauloClock } from "@/lib/peak";
import type { HeatmapCell } from "@/lib/types";

// Mapa de calor dia da semana × hora: fração do tempo de operação observado
// em que a linha esteve com falha. Verde = sem falha; de âmbar a vermelho,
// mais falha. Tom neutro = sem leitura; ponto = fora do horário de operação.
// Toque, passe o mouse ou use as setas para ver o detalhe de cada hora.

type Pos = { row: number; hour: number };

const fill = (s: CellState) =>
  s.kind === "data" ? `var(--fail-${s.bin})` : s.kind === "closed" ? "transparent" : "var(--surface-1)";

function describe(dow: number, hour: number, s: CellState): string {
  const when = `${dayLabel(dow, true)}, ${hourRange(hour)}`;
  if (s.kind === "no-data") return `${when}: ainda sem leitura do coletor.`;
  if (s.kind === "closed") return `${when}: fora do horário de operação.`;
  if (s.disrupted === 0) return `${when}: sem falha em ${formatDuration(s.service)} observados.`;
  return `${when}: ${formatPercent(s.ratio)} do tempo com falha (${formatDuration(s.disrupted)} de ${formatDuration(s.service)} observados).`;
}

const sinceLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });

export function Heatmap({ cells, days, since }: { cells: HeatmapCell[]; days: number; since?: string | null }) {
  const byKey = useMemo(() => new Map(cells.map((c) => [`${c.day_of_week}-${c.hour}`, c])), [cells]);
  const summary = useMemo(() => summarize(cells), [cells]);
  const [sel, setSel] = useState<Pos | null>(null);
  const [now, setNow] = useState<{ dow: number; hour: number } | null>(null);

  // Dia e hora atuais em São Paulo, só no cliente (evita diferença na hidratação).
  useEffect(() => {
    const tick = () => {
      const { weekday, minutes } = saoPauloClock(new Date());
      setNow({ dow: weekday, hour: Math.floor(minutes / 60) });
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  const stateAt = (row: number, hour: number) => cellState(byKey.get(`${HEATMAP_DAYS_ORDER[row].dow}-${hour}`));
  const selected = sel ? describe(HEATMAP_DAYS_ORDER[sel.row].dow, sel.hour, stateAt(sel.row, sel.hour)) : null;
  const sparse = summary.coveredSlots < 7 * 24 * 0.6;

  const onKey = (e: React.KeyboardEvent) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    };
    const d = moves[e.key];
    if (!d) return;
    e.preventDefault();
    setSel((p) => {
      const base = p ?? { row: 0, hour: 0 };
      return { row: (base.row + d[0] + 7) % 7, hour: (base.hour + d[1] + 24) % 24 };
    });
  };

  return (
    <figure className="space-y-4">
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <Stat label="Com falha" value={summary.ratio === null ? "—" : formatPercent(summary.ratio)} />
        <Stat
          label="Pior hora"
          value={summary.worst ? `${dayLabel(summary.worst.dow)} ${summary.worst.hour}h` : "Nenhuma"}
        />
        <Stat
          label="Observado"
          value={summary.serviceSeconds > 0 ? formatDuration(summary.serviceSeconds) : "—"}
        />
      </dl>

      <div className="-mx-1 overflow-x-auto px-1 py-1">
        <div
          className="grid min-w-[540px] gap-[3px] rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus"
          style={{ gridTemplateColumns: "2.6rem repeat(24, minmax(0, 1fr))" }}
          tabIndex={0}
          role="group"
          aria-label={`Falhas por dia e horário, últimos ${days} dias. Use as setas para percorrer as horas.`}
          onKeyDown={onKey}
          onMouseLeave={() => setSel(null)}
        >
          <span />
          {Array.from({ length: 24 }, (_, h) => {
            const p = peakHour(h);
            return (
              <span
                key={`p${h}`}
                aria-hidden="true"
                className={`h-1 rounded-full ${p === "peak" ? "bg-brand/55" : p === "moderate" ? "bg-brand/20" : ""}`}
              />
            );
          })}

          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span
              key={`h${h}`}
              aria-hidden="true"
              className={`text-center text-[10px] tabular-nums leading-5 ${
                now?.hour === h ? "font-semibold text-brand" : "text-ink-2"
              }`}
            >
              {h % 3 === 0 || now?.hour === h ? `${h}h` : ""}
            </span>
          ))}

          {HEATMAP_DAYS_ORDER.flatMap(({ dow, label }, row) => [
            <span
              key={`d${dow}`}
              aria-hidden="true"
              className={`flex items-center gap-1 text-[11px] ${now?.dow === dow ? "font-semibold text-strong" : "text-ink-2"}`}
            >
              {label}
              {now?.dow === dow && <span className="size-1.5 rounded-full bg-brand" />}
            </span>,
            ...Array.from({ length: 24 }, (_, h) => {
              const s = stateAt(row, h);
              const isSel = sel?.row === row && sel.hour === h;
              const isNow = now?.dow === dow && now.hour === h;
              return (
                <span
                  key={`${dow}-${h}`}
                  aria-hidden="true"
                  onMouseEnter={() => setSel({ row, hour: h })}
                  onClick={() => setSel({ row, hour: h })}
                  className={`relative grid h-7 cursor-pointer place-items-center rounded-[5px] transition-transform duration-100 ${
                    isSel ? "z-10 scale-110 ring-2 ring-strong" : isNow ? "ring-2 ring-brand ring-offset-1 ring-offset-surface" : ""
                  }`}
                  style={{ backgroundColor: fill(s) }}
                >
                  {s.kind === "closed" && <span className="size-1 rounded-full bg-muted" />}
                </span>
              );
            }),
          ])}
        </div>
      </div>

      <p aria-live="polite" className="flex min-h-11 items-center rounded-xl border border-rule px-3 py-2.5 text-xs text-ink">
        {selected ?? (
          <span className="text-ink-2">
            Toque ou passe o mouse sobre uma hora para ver o detalhe.
            {summary.worst &&
              ` A hora com mais falha foi ${dayLabel(summary.worst.dow, true).toLowerCase()}, ${hourRange(
                summary.worst.hour,
              )}: ${formatPercent(summary.worst.ratio)} do tempo.`}
          </span>
        )}
      </p>

      <figcaption className="space-y-3 text-[11px] text-ink-2">
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
          <span className="pb-4">Tempo com falha</span>
          <span className="inline-flex">
            {FAIL_BINS.map((b, i) => (
              <span key={b.label} className="flex flex-col items-center">
                <span
                  className={`h-2.5 w-11 ${i === 0 ? "rounded-l-md" : ""} ${i === FAIL_BINS.length - 1 ? "rounded-r-md" : ""}`}
                  style={{ backgroundColor: `var(--fail-${i})` }}
                />
                <span className="mt-1 tabular-nums">{b.label}</span>
              </span>
            ))}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-[3px] bg-surface-1 ring-1 ring-rule" /> sem leitura
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="grid size-3 place-items-center rounded-[3px] ring-1 ring-rule">
              <span className="size-1 rounded-full bg-muted" />
            </span>
            fora do horário
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-brand/55" /> pico típico (seg–sex)
          </span>
        </div>
        {sparse && (
          <p>
            O histórico ainda está se formando{since ? ` (coleta desde ${sinceLabel(since)})` : ""}. As horas
            sem leitura vão sendo preenchidas a cada semana de coleta.
          </p>
        )}
      </figcaption>

      <div className="sr-only">
      <table>
        <caption>Fração do tempo com falha por dia da semana e hora, últimos {days} dias</caption>
        <tbody>
          {HEATMAP_DAYS_ORDER.map(({ dow, long }, row) => (
            <tr key={dow}>
              <th scope="row">{long}</th>
              {Array.from({ length: 24 }, (_, h) => (
                <td key={h}>{describe(dow, h, stateAt(row, h))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-1 px-3 py-2.5">
      <dt className="text-ink-2">{label}</dt>
      <dd className="mt-0.5 whitespace-nowrap text-[15px] font-semibold tabular-nums text-strong sm:text-lg">{value}</dd>
    </div>
  );
}
