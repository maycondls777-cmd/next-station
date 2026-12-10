import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Heatmap } from "@/components/heatmap";
import { LiveRefresh } from "@/components/live-refresh";
import { LineRatings } from "@/components/ratings/line-ratings";
import { StatusIcon } from "@/components/icons";
import { Stat } from "@/components/stat";
import { LineBadge, StatusPill, TONE_TEXT } from "@/components/status";
import { Timeline, TimelineLegend } from "@/components/timeline";
import {
  getAvailability,
  getCollectorHealth,
  getCurrentLines,
  getHeatmap,
  getIncidents,
  getRecentPeriods,
} from "@/lib/data";
import { publicSupabase } from "@/lib/supabase";
import { formatDateTime, formatDay, formatDuration, formatPercent } from "@/lib/format";
import { STATUS } from "@/lib/status";
import type { Availability } from "@/lib/types";

// Linhas conhecidas: pré-renderizadas no build. Uma linha nova (ex.: 6) ainda
// abre pela URL, renderizada na primeira visita.
export function generateStaticParams() {
  return [1, 2, 3, 4, 5, 8, 9, 15, 17].map((id) => ({ id: String(id) }));
}

const HEATMAP_DAYS = 90;

export async function generateMetadata({ params }: PageProps<"/linha/[id]">): Promise<Metadata> {
  const { id } = await params;
  const line = (await getCurrentLines()).find((l) => String(l.line_id) === id);
  const title = line ? `Linha ${line.line_id} – ${line.line_name}` : `Linha ${id}`;
  return {
    title,
    description: `${title}: situação atual, linha do tempo de 7 dias, ocorrências e mapa de calor por dia e horário.`,
    alternates: { canonical: `/linha/${id}` },
  };
}

export default function LinePage({ params }: PageProps<"/linha/[id]">) {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">
      <Link href="/" className="text-sm text-ink-2 hover:text-ink">
        ← Todas as linhas
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface-2" />}>
        <LineDetail params={params} />
      </Suspense>
    </div>
  );
}

function ratioOf(rows: Availability[], lineId: number) {
  const row = rows.find((r) => r.line_id === lineId);
  return row && row.normal_ratio !== null ? row : null;
}

async function LineDetail({ params }: { params: PageProps<"/linha/[id]">["params"] }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [lines, health, week, day, sevenDays, month, incidents, heatmap] = await Promise.all([
    getCurrentLines(),
    getCollectorHealth(),
    getRecentPeriods(24 * 7, id),
    getAvailability(24),
    getAvailability(24 * 7),
    getAvailability(24 * 30),
    getIncidents(id),
    getHeatmap(id, HEATMAP_DAYS),
  ]);
  const line = lines.find((l) => l.line_id === id);
  if (!line) notFound();

  const d1 = ratioOf(day, id);
  const d7 = ratioOf(sevenDays, id);
  const d30 = ratioOf(month, id);
  const since = health.firstRunAt;

  return (
    <>
      <section className="flex items-start gap-4">
        <LineBadge id={line.line_id} color={line.color_hex} size="lg" />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Linha {line.line_id}-{line.line_name}
          </h1>
          <div className="mt-1">
            <StatusPill status={line.is_stale ? null : line.status} size="lg" />
          </div>
          {line.detail_text && <p className="mt-1 text-sm text-ink-2">{line.detail_text}</p>}
          {line.status_since && !line.is_stale && (
            <p className="mt-1 text-xs text-ink-2">Desde {formatDateTime(line.status_since)}</p>
          )}
          <div className="mt-3">
            <LiveRefresh every={60} />
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-sm font-medium text-ink-2">Como está a linha agora, para quem está viajando</h2>
        <p className="mb-3 text-xs text-ink-2">Avaliações anônimas dos últimos 30 minutos. Não é informação oficial.</p>
        <LineRatings
          supabase={publicSupabase()}
          lines={[{ id: line.line_id, name: line.line_name, color: line.color_hex }]}
          lineId={line.line_id}
        />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-medium text-ink-2">Tempo em operação normal</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Últimas 24 h" value={d1 ? formatPercent(d1.normal_ratio!) : "—"} />
          <Stat label="Últimos 7 dias" value={d7 ? formatPercent(d7.normal_ratio!) : "—"} />
          <Stat label="Últimos 30 dias" value={d30 ? formatPercent(d30.normal_ratio!) : "—"} />
          <Stat
            label="Ocorrências em 30 dias"
            value={String(d30?.incidents ?? 0)}
            hint={d30?.avg_incident_seconds ? `duração média ${formatDuration(d30.avg_incident_seconds)}` : undefined}
          />
        </div>
        <p className="mt-2 text-xs text-ink-2">
          Fração do tempo observado em horário de operação.
          {since && ` Histórico desde ${formatDateTime(since)}; períodos mais longos contam só o que foi observado.`}
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-medium text-ink-2">Últimos 7 dias</h2>
        <Timeline periods={week.periods} from={week.from} to={week.to} axis="days" height="md" />
        <div className="mt-3">
          <TimelineLegend />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-medium text-ink-2">Ocorrências</h2>
        {incidents.length === 0 ? (
          <p className="glass rounded-2xl px-4 py-6 text-sm text-ink-2">
            Nenhuma falha registrada{since ? ` desde ${formatDay(since)}` : ""}.
          </p>
        ) : (
          <ol className="glass divide-y divide-rule overflow-hidden rounded-2xl">
            {incidents.map((incident) => {
              const meta = STATUS[incident.worst_status];
              return (
                <li key={incident.incident_id} className="flex gap-3 px-4 py-3">
                  <StatusIcon icon={meta.icon} className={`mt-0.5 size-4 shrink-0 ${TONE_TEXT[meta.tone]}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <span className="font-medium">{meta.label}</span>
                      <span className="text-sm tabular-nums text-ink-2">
                        {formatDateTime(incident.started_at)}
                        {incident.is_ongoing ? " · em andamento" : ` · ${formatDuration(incident.duration_seconds)}`}
                      </span>
                    </div>
                    {(incident.first_detail_text ?? incident.first_status_text) && (
                      <p className="mt-0.5 text-sm text-ink-2">{incident.first_detail_text ?? incident.first_status_text}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section>
        <h2 className="mb-1 text-sm font-medium text-ink-2">Falhas por dia e horário</h2>
        <p className="mb-3 text-xs text-ink-2">Últimos {HEATMAP_DAYS} dias, horário de São Paulo.</p>
        <Heatmap cells={heatmap} days={HEATMAP_DAYS} />
      </section>
    </>
  );
}
