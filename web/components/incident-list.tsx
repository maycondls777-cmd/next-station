import Link from "next/link";
import { formatDateTime, formatDuration } from "@/lib/format";
import { STATUS } from "@/lib/status";
import type { Incident } from "@/lib/types";
import { StatusIcon } from "./icons";
import { LineBadge, TONE_TEXT } from "./status";

/** Lista de ocorrências. Com `lines`, mostra o selo da linha e liga para ela. */
export function IncidentList({
  incidents,
  lines,
}: {
  incidents: Incident[];
  lines?: Record<number, { name: string; color: string }>;
}) {
  return (
    <ol className="card divide-y divide-rule overflow-hidden">
      {incidents.map((incident) => {
        const meta = STATUS[incident.worst_status];
        const line = lines?.[incident.line_id];
        return (
          <li key={incident.incident_id} className="flex gap-3 px-4 py-4">
            {line ? (
              <Link href={`/linha/${incident.line_id}`} aria-label={`Linha ${incident.line_id} – ${line.name}`}>
                <LineBadge id={incident.line_id} color={line.color} size="sm" />
              </Link>
            ) : null}
            <StatusIcon icon={meta.icon} className={`mt-0.5 size-5 shrink-0 ${TONE_TEXT[meta.tone]}`} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-semibold text-strong">
                  {meta.label}
                  {line && <span className="font-normal text-ink-2"> · {line.name}</span>}
                </span>
                <span className="text-sm tabular-nums text-ink-2">
                  {formatDateTime(incident.started_at)}
                  {incident.is_ongoing ? " · em andamento" : ` · ${formatDuration(incident.duration_seconds)}`}
                </span>
              </div>
              {(incident.first_detail_text ?? incident.first_status_text) && (
                <p className="mt-1 text-sm leading-relaxed text-ink-2">{incident.first_detail_text ?? incident.first_status_text}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
