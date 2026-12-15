import Link from "next/link";
import { formatDuration, formatTime } from "@/lib/format";
import type { FeedDay, FeedIncident } from "@/lib/incident-feed";
import { STATUS } from "@/lib/status";
import { StatusIcon } from "./icons";
import { LineBadge, TONE_TEXT } from "./status";

type Lines = Record<number, { name: string; color: string }>;

/** Registro de ocorrências agrupado por dia, com as atualizações de cada uma. */
export function IncidentTimeline({ days, lines }: { days: FeedDay[]; lines: Lines }) {
  return (
    <div className="space-y-8">
      {days.map((day) => (
        <section key={day.key} aria-labelledby={`dia-${day.key}`} className="space-y-3">
          <h3 id={`dia-${day.key}`} className="flex items-baseline gap-2 text-sm font-semibold text-strong">
            {day.label}
            <span className="font-normal text-ink-2">
              · {day.incidents.length} {day.incidents.length === 1 ? "ocorrência" : "ocorrências"}
            </span>
          </h3>
          <ol className="space-y-3">
            {day.incidents.map((item) => (
              <li key={item.incident.incident_id}>
                <IncidentCard item={item} line={lines[item.incident.line_id]} />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function IncidentCard({ item, line }: { item: FeedIncident; line?: { name: string; color: string } }) {
  const { incident, updates, end, source } = item;
  const meta = STATUS[incident.worst_status];
  const lineName = line?.name ?? incident.line_name ?? `Linha ${incident.line_id}`;
  const ongoing = incident.is_ongoing;

  return (
    <article className="card overflow-hidden" aria-label={`${meta.label} na linha ${incident.line_id} – ${lineName}`}>
      <header className="flex gap-3 px-4 pt-4 sm:px-5">
        <Link href={`/linha/${incident.line_id}`} aria-label={`Linha ${incident.line_id} – ${lineName}`} className="shrink-0">
          <LineBadge id={incident.line_id} color={line?.color ?? incident.color_hex ?? "#64748b"} size="sm" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h4 className="flex items-center gap-1.5 font-semibold text-strong">
              <StatusIcon icon={meta.icon} className={`size-4 shrink-0 ${TONE_TEXT[meta.tone]}`} />
              {meta.label}
              <span className="font-normal text-ink-2">· {lineName}</span>
            </h4>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                ongoing
                  ? "bg-[color-mix(in_oklab,var(--warning)_16%,transparent)] text-strong"
                  : "bg-surface-1 text-ink-2"
              }`}
            >
              {ongoing ? "Em andamento" : "Resolvida"}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-ink-2">
            início {formatTime(incident.started_at)}
            {end ? ` · fim ${formatTime(end.at)}` : ""}
            {` · ${ongoing ? "há" : "duração"} ${formatDuration(incident.duration_seconds)}`}
            {" · Detectada automaticamente"}
          </p>
        </div>
      </header>

      <ol className="mt-3 space-y-2.5 border-t border-rule px-4 py-3 sm:px-5" aria-label="Atualizações">
        {updates.map((u) => (
          <li key={u.at + u.text} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-3 text-sm">
            <time dateTime={u.at} className="pt-px font-mono text-xs tabular-nums text-ink-2">
              {formatTime(u.at)}
            </time>
            <p className="leading-relaxed text-ink">
              {u.text} <span className="text-xs text-ink-2">(fonte: {source})</span>
            </p>
          </li>
        ))}
        {end && (
          <li className="grid grid-cols-[3rem_minmax(0,1fr)] gap-3 text-sm">
            <time dateTime={end.at} className="pt-px font-mono text-xs tabular-nums text-ink-2">
              {formatTime(end.at)}
            </time>
            <p className={`leading-relaxed ${end.kind === "normalized" ? "text-good" : "text-ink-2"}`}>{end.text}</p>
          </li>
        )}
      </ol>
    </article>
  );
}
