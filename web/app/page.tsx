import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CollectorHealthNote } from "@/components/collector-health";
import { NetworkExplorer } from "@/components/network/network-explorer";
import { LineBadge, StatusPill } from "@/components/status";
import { Timeline, TimelineLegend } from "@/components/timeline";
import { getCollectorHealth, getCurrentLines, getNetwork, getRecentPeriods } from "@/lib/data";
import { formatAgo, formatTime } from "@/lib/format";
import { liveByLine } from "@/lib/network-live";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Situação das linhas</h1>
        <p className="mt-1 text-sm text-ink-2">Metrô de São Paulo e linhas 8 e 9, agora e nas últimas 24 horas.</p>
      </div>
      <Suspense fallback={<BoardSkeleton />}>
        <Board />
      </Suspense>
    </div>
  );
}

// Detalhe que só repete a situação ("Situação Normal") não acrescenta nada.
function usefulDetail(detail: string | null, statusText: string | null) {
  if (!detail) return null;
  const d = detail.toLowerCase();
  if (d === statusText?.toLowerCase() || d === "situação normal" || d === "operação normal") return null;
  return detail;
}

async function Board() {
  const [lines, health, recent, network] = await Promise.all([
    getCurrentLines(),
    getCollectorHealth(),
    getRecentPeriods(24),
    getNetwork(),
  ]);
  const normal = lines.filter((l) => l.status === "normal" && !l.is_stale).length;
  const disrupted = lines.filter((l) => l.is_disruption && !l.is_stale).length;

  return (
    <>
      <div className="space-y-2">
        <p className="text-lg">
          <span className="font-semibold">{normal}</span> de {lines.length} linhas em operação normal
          {disrupted > 0 && (
            <>
              {" · "}
              <span className="font-semibold">{disrupted}</span> com falha
            </>
          )}
        </p>
        <CollectorHealthNote health={health} />
      </div>

      <ul className="divide-y divide-rule overflow-hidden rounded-lg border border-rule bg-surface-1">
        {lines.map((line) => {
          const detail = usefulDetail(line.detail_text, line.status_text);
          const periods = recent.periods.filter((p) => p.line_id === line.line_id);
          return (
            <li key={line.line_id}>
              <Link
                href={`/linha/${line.line_id}`}
                className="grid gap-3 px-4 py-4 transition-colors hover:bg-surface-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-center sm:gap-6"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <LineBadge id={line.line_id} color={line.color_hex} />
                  <div className="min-w-0">
                    <div className="font-medium">{line.line_name}</div>
                    <StatusPill status={line.is_stale ? null : line.status} />
                    {detail && <p className="mt-0.5 text-sm text-ink-2">{detail}</p>}
                    {line.status_since && !line.is_stale && (
                      <p className="mt-0.5 text-xs text-ink-2">
                        Desde {formatTime(line.status_since)} ({formatAgo(line.status_since, health.checkedAt).replace("há ", "")})
                      </p>
                    )}
                  </div>
                </div>
                <Timeline periods={periods} from={recent.from} to={recent.to} />
              </Link>
            </li>
          );
        })}
      </ul>
      <TimelineLegend />

      <NetworkExplorer network={network} live={liveByLine(lines)} variant="compact" />
    </>
  );
}

function BoardSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Carregando situação das linhas">
      <div className="h-6 w-64 animate-pulse rounded bg-surface-2" />
      <div className="h-[420px] animate-pulse rounded-lg bg-surface-2" />
    </div>
  );
}
