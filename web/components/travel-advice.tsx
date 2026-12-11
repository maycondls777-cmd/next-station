"use client";

import { Clock } from "lucide-react";
import { useNow } from "@/components/line-hours";
import { saoPauloClock } from "@/lib/peak";
import { travelAdvice, type DayLevel } from "@/lib/travel-advice";

// "Quando ir": barra do dia (fechado / tranquilo / pico) com a hora atual e
// uma recomendação. Baseado no horário publicado e no padrão típico de pico,
// não em medição de lotação.

const FILL: Record<DayLevel, string> = {
  closed: "bg-surface-2",
  calm: "bg-good/70",
  moderate: "bg-warning/50",
  peak: "bg-warning",
  intense: "bg-serious",
};
const TEXT: Record<DayLevel, string> = {
  closed: "text-ink-2",
  calm: "text-good",
  moderate: "text-warning",
  peak: "text-warning",
  intense: "text-serious",
};
/** Em pico, o quadro inteiro ganha destaque (pedido: deixar o pico evidente). */
const FRAME: Record<DayLevel, string> = {
  closed: "border-rule",
  calm: "border-rule",
  moderate: "border-warning/40 bg-warning/5",
  peak: "border-warning/60 bg-warning/10",
  intense: "border-serious/60 bg-serious/10",
};

const LEGEND: [DayLevel, string][] = [
  ["calm", "Mais tranquilo"],
  ["moderate", "Moderado"],
  ["peak", "Pico"],
  ["intense", "Auge"],
  ["closed", "Fechado"],
];

const DAY = 24 * 60;
const pct = (m: number) => `${(m / DAY) * 100}%`;

export function TravelAdvice({
  lineIds = [],
  variant = "card",
  size = "md",
}: {
  lineIds?: number[];
  variant?: "card" | "planner";
  /** "lg": versão em destaque no topo da página inicial. */
  size?: "md" | "lg";
}) {
  const lg = size === "lg";
  const now = useNow();
  if (!now) return <div className={variant === "card" ? `${lg ? "h-[236px] rounded-2xl" : "h-[132px] rounded-xl"} animate-pulse bg-surface-1` : "h-24"} aria-hidden="true" />;

  const a = travelAdvice(now, lineIds);
  const d = saoPauloClock(now).minutes;

  return (
    <section
      className={`${lg ? "rounded-2xl p-5" : variant === "card" ? "rounded-xl p-3.5" : "rounded-xl p-3"} border ${FRAME[a.level]} ${a.level === "calm" || a.level === "closed" ? (variant === "card" ? "bg-surface-1" : "") : ""}`}
      aria-label="Quando ir"
    >
      <div className={`flex items-start ${lg ? "gap-3" : "gap-2.5"}`}>
        <Clock className={`mt-0.5 shrink-0 ${lg ? "size-6" : "size-4"} ${TEXT[a.level]}`} aria-hidden="true" />
        <div className="min-w-0" role="status">
          <p className={`font-semibold text-strong ${lg ? "text-lg leading-snug" : "text-sm"}`}>{a.headline}</p>
          <p className={`mt-0.5 leading-snug text-ink-2 ${lg ? "text-sm" : "text-xs"}`}>{a.detail}</p>
        </div>
      </div>

      {/* Barra do dia: 0h a 24h */}
      <div className={lg ? "mt-5" : "mt-3"} aria-hidden="true">
        <div className={`relative overflow-hidden rounded-full bg-surface-2 ${lg ? "h-3.5" : "h-2.5"}`}>
          {a.segments.map((s) => (
            <span key={s.from} className={`absolute inset-y-0 ${FILL[s.level]}`} style={{ left: pct(s.from), width: pct(s.to - s.from) }} />
          ))}
        </div>
        <div className={`relative ${lg ? "h-5" : "h-4"}`}>
          <span className={`absolute top-0 -ml-px w-0.5 rounded bg-strong ${lg ? "h-2.5" : "h-2"}`} style={{ left: pct(d) }} />
          {[0, 6, 12, 18, 24].map((h) => (
            <span
              key={h}
              className={`absolute top-1 tabular-nums text-ink-2 ${lg ? "text-xs" : "text-[10px]"}`}
              style={{ left: pct(h * 60), transform: h === 0 ? "none" : h === 24 ? "translateX(-100%)" : "translateX(-50%)" }}
            >
              {h}h
            </span>
          ))}
        </div>
      </div>

      {a.calmWindows.length > 0 && (
        <p className={`text-ink ${lg ? "mt-4 text-sm" : "mt-2 text-xs"}`}>
          <span className="text-ink-2">{a.weekend ? "Hoje: " : "Mais tranquilo hoje: "}</span>
          {a.calmWindows.join(" · ")}
        </p>
      )}

      <p className="sr-only">
        {a.headline}. {a.detail} Faixas mais tranquilas hoje: {a.calmWindows.join(", ")}.
      </p>

      {variant === "card" && (
        <ul className={`flex flex-wrap gap-x-3 gap-y-1 text-ink-2 ${lg ? "mt-3 text-xs" : "mt-2 text-[10px]"}`} aria-hidden="true">
          {LEGEND.map(([l, label]) => (
            <li key={l} className="inline-flex items-center gap-1">
              <span className={`rounded-full ${lg ? "size-2.5" : "size-2 rounded-sm"} ${FILL[l]}`} />
              {label}
            </li>
          ))}
        </ul>
      )}
      <p className={`leading-snug text-ink-2 ${lg ? "mt-3 text-xs" : "mt-1.5 text-[10px]"}`}>
        Padrão típico de dias úteis e horário publicado pelos operadores; não é medição de lotação.
        {a.unknownHoursLines.length > 0 && ` Sem horário publicado: linha ${a.unknownHoursLines.join(", ")}.`}
      </p>
    </section>
  );
}
