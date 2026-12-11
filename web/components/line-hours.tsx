"use client";

import { Clock, ExternalLink } from "lucide-react";
import { useSyncExternalStore } from "react";
import { CHECKED_AT, hoursOf, openAt, type OpenState, type TransferRule } from "@/lib/operating-hours";

/** Minuto atual (relógio compartilhado). null no servidor e na hidratação. */
const minuteNow = () => Math.floor(Date.now() / 60_000);
function subscribeMinute(onChange: () => void) {
  const id = setInterval(onChange, 15_000);
  return () => clearInterval(id);
}

export function useNow(): Date | null {
  const minute = useSyncExternalStore(subscribeMinute, minuteNow, () => null);
  return minute === null ? null : new Date(minute * 60_000);
}

const DOT: Record<OpenState, string> = {
  open: "bg-good",
  closed: "bg-ink-2",
  unknown: "border border-ink-2 bg-transparent",
};

/** "Aberta · até 0h" / "Fechada · abre às 4h40" / "Sem horário publicado". */
export function OpenBadge({ lineId }: { lineId: number }) {
  const now = useNow();
  if (!now) return <span className="inline-block h-4 w-28 animate-pulse rounded bg-surface-2" aria-hidden="true" />;
  const info = openAt(lineId, now);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-2">
      <span className={`size-1.5 shrink-0 rounded-full ${DOT[info.state]}`} aria-hidden="true" />
      {info.label}
    </span>
  );
}

const checked = CHECKED_AT.split("-").reverse().join("/");

/** Bloco completo: horário publicado, estado agora, observações e fonte. */
export function LineHoursPanel({ lineId }: { lineId: number }) {
  const hours = hoursOf(lineId);
  const now = useNow();
  const notice = now ? openAt(lineId, now).notice : null;

  return (
    <section className="card space-y-3 p-4" aria-labelledby={`horario-${lineId}`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-brand-2" aria-hidden="true">
          <Clock className="size-4" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 id={`horario-${lineId}`} className="text-sm font-semibold text-strong">
            Horário de funcionamento
          </h2>
          <p className="text-sm text-ink">{hours.summary}</p>
          <OpenBadge lineId={lineId} />
        </div>
      </div>
      {notice && <p className="rounded-lg border border-warning/40 px-3 py-2 text-sm text-ink">{notice}</p>}
      {hours.kind === "published" && hours.notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-xs text-ink-2">
          {hours.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      {hours.source && <SourceLink source={hours.source} />}
    </section>
  );
}

export function SourceLink({ source }: { source: { label: string; url: string } }) {
  return (
    <p className="text-xs text-ink-2">
      Fonte:{" "}
      <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 underline-offset-2 hover:text-ink hover:underline">
        {source.label}
        <ExternalLink className="size-3" aria-hidden="true" />
      </a>{" "}
      · conferido em {checked}
    </p>
  );
}

/** Regras de integração gratuita de uma estação. */
export function TransferRules({ rules }: { rules: TransferRule[] }) {
  if (rules.length === 0) return null;
  const sources = [...new Map(rules.map((r) => [r.source.url, r.source])).values()];
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-medium uppercase tracking-wider text-ink-2">Integração gratuita</p>
      <ul className="space-y-1.5 text-sm text-ink">
        {rules.map((r) => (
          <li key={r.text}>{r.text}</li>
        ))}
      </ul>
      {sources.map((s) => (
        <SourceLink key={s.url} source={s} />
      ))}
    </div>
  );
}
