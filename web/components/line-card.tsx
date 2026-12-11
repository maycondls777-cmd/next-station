import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { OpenBadge } from "@/components/line-hours";
import { formatAgo, formatTime } from "@/lib/format";
import { STATUS, usefulDetail } from "@/lib/status";
import type { CurrentLine, Period } from "@/lib/types";
import { CrowdChip } from "./ratings/crowd-chip";
import { LineBadge, StatusPill } from "./status";
import { Timeline } from "./timeline";

/** Cartão de uma linha no painel: situação oficial, passageiros e 24 h. */
export function LineCard({
  line,
  periods,
  from,
  to,
  now,
}: {
  line: CurrentLine;
  periods: Period[];
  from: string;
  to: string;
  now: string;
}) {
  const status = line.is_stale ? null : line.status;
  const tone = status ? STATUS[status].tone : "muted";
  const alert = !line.is_stale && line.is_disruption;
  const detail = usefulDetail(line.detail_text, line.status_text);

  return (
    <Link
      href={`/linha/${line.line_id}`}
      className={`card line-stripe group flex h-full flex-col gap-3 p-3.5 pt-4.5 sm:gap-4 sm:p-4 sm:pt-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
        alert ? "border-[color-mix(in_oklab,var(--warning)_45%,transparent)]! bg-[color-mix(in_oklab,var(--warning)_7%,var(--surface-1))]!" : ""
      }`}
      style={{ "--line": line.color_hex } as React.CSSProperties}
      aria-label={`Linha ${line.line_id} – ${line.line_name}: ${status ? STATUS[status].label : "sem leitura"}. Ver detalhes`}
    >
      <div className="flex items-start gap-3">
        <LineBadge id={line.line_id} color={line.color_hex} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate text-[15px] font-semibold text-strong">{line.line_name}</h3>
            <ChevronRight className="size-4 shrink-0 text-ink-2 transition group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:block">
            <StatusPill status={status} />
            <div className="sm:mt-1">
              <OpenBadge lineId={line.line_id} />
            </div>
          </div>
        </div>
      </div>

      {detail && (
        <p className={`line-clamp-3 text-sm leading-snug ${tone === "good" ? "text-ink-2" : "text-ink"}`}>{detail}</p>
      )}

      <div className="mt-auto space-y-3">
        <CrowdChip lineId={line.line_id} />
        {/* No celular a barra de 24 h fica na página da linha: o cartão mostra só o essencial. */}
        <div className="hidden sm:block">
          <Timeline periods={periods} from={from} to={to} axis="none" />
          <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-ink-2">
            <span>{formatTime(from)}</span>
            {line.status_since && !line.is_stale ? (
              <span>
                Assim desde {formatTime(line.status_since)} ({formatAgo(line.status_since, now).replace("há ", "")})
              </span>
            ) : (
              <span>agora</span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
