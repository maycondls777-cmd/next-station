import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { OpenBadge } from "@/components/line-hours";
import { formatAgo, formatTime } from "@/lib/format";
import { STATUS, usefulDetail } from "@/lib/status";
import type { CurrentLine, Period } from "@/lib/types";
import { CrowdChip } from "./ratings/crowd-chip";
import { LineBadge, StatusPill } from "./status";
import { Timeline } from "./timeline";

/**
 * Uma linha do quadro de status: número e nome, situação oficial, relatos de
 * passageiros e, em telas maiores, a faixa das últimas 24 h.
 */
export function LineRow({
  line,
  periods,
  from,
  to,
  now,
  incidents,
}: {
  line: CurrentLine;
  periods: Period[];
  from: string;
  to: string;
  now: string;
  /** Ocorrências na janela recente, com o rótulo da janela ("em 30 dias", "desde 10/12"). */
  incidents?: { count: number; label: string };
}) {
  const status = line.is_stale ? null : line.status;
  const tone = status ? STATUS[status].tone : "muted";
  const alert = !line.is_stale && line.is_disruption;
  const detail = usefulDetail(line.detail_text, line.status_text);

  return (
    <Link
      href={`/linha/${line.line_id}`}
      className={`group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 px-4 py-4 transition hover:bg-surface-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:px-5 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,400px)_auto] lg:items-center lg:gap-x-6 ${
        alert ? "bg-[color-mix(in_oklab,var(--warning)_6%,var(--surface))]" : ""
      }`}
      aria-label={`Linha ${line.line_id} – ${line.line_name}: ${status ? STATUS[status].label : "sem leitura"}. Ver detalhes`}
    >
      <LineBadge id={line.line_id} color={line.color_hex} />
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-strong">{line.line_name}</h3>
          <OpenBadge lineId={line.line_id} />
        </div>
        <StatusPill status={status} />
        {detail && (
          <p className={`line-clamp-3 max-w-prose text-sm leading-snug ${tone === "good" ? "text-ink-2" : "text-ink"}`}>{detail}</p>
        )}
        <CrowdChip lineId={line.line_id} quiet />
        {incidents && (
          <p className="text-xs tabular-nums text-ink-2">
            {incidents.count === 0 ? "Nenhuma ocorrência" : `${incidents.count} ${incidents.count === 1 ? "ocorrência" : "ocorrências"}`}{" "}
            {incidents.label}
          </p>
        )}
      </div>
      {/* A faixa de 24 h só aparece em telas largas; no celular ela fica na página da linha. */}
      <div className="col-span-3 hidden lg:col-span-1 lg:block">
        <Timeline periods={periods} from={from} to={to} axis="none" />
        <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums text-ink-2">
          <span>{formatTime(from)}</span>
          {line.status_since && !line.is_stale ? (
            <span>
              desde {formatTime(line.status_since)} · {formatAgo(line.status_since, now).replace("há ", "")}
            </span>
          ) : (
            <span>agora</span>
          )}
        </div>
      </div>
      <ChevronRight
        className="mt-2 size-4 shrink-0 text-ink-2 transition group-hover:translate-x-0.5 group-hover:text-ink lg:mt-0"
        aria-hidden="true"
      />
    </Link>
  );
}
