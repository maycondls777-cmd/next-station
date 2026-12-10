import { formatDateTime, formatDuration, formatTime } from "@/lib/format";
import { STATUS } from "@/lib/status";
import type { Period } from "@/lib/types";
import { TONE_BG } from "./status";

// Faixa horizontal com a situação da linha ao longo do tempo. O fundo
// hachurado é tempo sem leitura do coletor: nunca é pintado como "normal".

interface Props {
  periods: Period[];
  from: string;
  to: string;
  /** Rótulos do eixo: horas (janela curta), dias ou nenhum (miniatura). */
  axis?: "hours" | "days" | "none";
  height?: "sm" | "md";
}

export function Timeline({ periods, from, to, axis: wanted = "hours", height = "sm" }: Props) {
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  const span = Math.max(end - start, 60_000);
  // Janela de dias ainda curta (histórico recente): rótulos em horas.
  const axis = wanted === "days" && span < 36 * 3_600_000 ? "hours" : wanted;

  const segments = periods
    .map((p) => {
      const s = Math.max(new Date(p.started_at).getTime(), start);
      const e = Math.min(new Date(p.ended_at ?? p.last_seen_at).getTime(), end);
      return { p, s, e };
    })
    .filter(({ s, e }) => e > s);

  const ticks = axis === "hours" ? 4 : 7;

  return (
    <div>
      <div
        className={`no-data relative w-full overflow-hidden rounded-[3px] ${height === "md" ? "h-6" : "h-2"}`}
        role="img"
        aria-label={`Situação de ${formatDateTime(from)} a ${formatDateTime(to)}`}
      >
        {segments.map(({ p, s, e }) => {
          const meta = STATUS[p.status];
          return (
            <div
              key={`${p.started_at}-${p.status}`}
              className={`absolute inset-y-0 ${TONE_BG[meta.tone]}`}
              style={{ left: `${((s - start) / span) * 100}%`, width: `max(2px, ${((e - s) / span) * 100}%)` }}
              title={`${meta.label} · ${formatDateTime(new Date(s).toISOString())} → ${
                p.ended_at ? formatDateTime(new Date(e).toISOString()) : "agora"
              } (${formatDuration((e - s) / 1000)})${p.detail_text ? `\n${p.detail_text}` : ""}`}
            />
          );
        })}
      </div>
      {axis !== "none" && <div className="mt-1 flex justify-between text-[11px] tabular-nums text-ink-2">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const t = new Date(start + (span * i) / ticks).toISOString();
          return <span key={i}>{i === ticks ? "agora" : axis === "hours" ? formatTime(t) : formatDateTime(t).split(" ")[0]}</span>;
        })}
      </div>}
    </div>
  );
}

export function TimelineLegend() {
  const items = ["normal", "special", "reduced_speed", "partial", "paralyzed", "closed"] as const;
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
      {items.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <span className={`inline-block size-2.5 rounded-[2px] ${TONE_BG[STATUS[s].tone]}`} />
          {STATUS[s].label}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <span className="no-data inline-block size-2.5 rounded-[2px] border border-rule" />
        Sem leitura
      </li>
    </ul>
  );
}
