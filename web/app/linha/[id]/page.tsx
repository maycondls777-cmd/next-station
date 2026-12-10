import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Heatmap } from "@/components/heatmap";
import { LiveRefresh } from "@/components/live-refresh";
import { LineRatings } from "@/components/ratings/line-ratings";
import { StatusIcon } from "@/components/icons";
import { RatingsProvider } from "@/components/ratings/ratings-provider";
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
import { STATUS, clampFrom, usefulDetail } from "@/lib/status";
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
    <RatingsProvider supabase={publicSupabase()}>
      <div className="mx-auto max-w-6xl space-y-6 px-4 pb-20 pt-6">
        <Suspense fallback={<div className="card h-96 animate-pulse" />}>
          <LineDetail params={params} />
        </Suspense>
      </div>
    </RatingsProvider>
  );
}

function ratioOf(rows: Availability[], lineId: number) {
  const row = rows.find((r) => r.line_id === lineId);
  return row && row.normal_ratio !== null ? row : null;
}

function Section({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-white">{title}</h2>
        {text && <p className="mt-0.5 text-sm text-ink-2">{text}</p>}
      </div>
      {children}
    </section>
  );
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
  const status = line.is_stale ? null : line.status;
  const detail = usefulDetail(line.detail_text, line.status_text);
  const weekFrom = clampFrom(week.from, since);
  const short = new Date(week.to).getTime() - new Date(weekFrom).getTime() < 6.5 * 24 * 3_600_000;

  return (
    <>
      <nav aria-label="Outras linhas" className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Link href="/#linhas" className="inline-flex items-center gap-1 text-sm text-ink-2 transition hover:text-white">
          <ArrowLeft className="size-4" aria-hidden="true" /> Todas as linhas
        </Link>
        <ul className="flex flex-wrap gap-1.5">
          {lines.map((l) => (
            <li key={l.line_id}>
              <Link
                href={`/linha/${l.line_id}`}
                aria-current={l.line_id === id ? "page" : undefined}
                aria-label={`Linha ${l.line_id} – ${l.line_name}`}
                className={`block rounded-md transition ${
                  l.line_id === id ? "ring-2 ring-white ring-offset-2 ring-offset-surface" : "opacity-50 hover:opacity-100"
                }`}
              >
                <LineBadge id={l.line_id} color={l.color_hex} size="sm" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <header
        className="card line-stripe overflow-hidden"
        style={
          {
            "--line": line.color_hex,
            backgroundImage: `radial-gradient(700px 260px at 0% 0%, color-mix(in oklab, ${line.color_hex} 22%, transparent), transparent 70%)`,
          } as React.CSSProperties
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-4 p-5 pt-7 sm:p-7 sm:pt-9">
          <div className="flex min-w-0 items-start gap-4">
            <LineBadge id={line.line_id} color={line.color_hex} size="lg" />
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-2">Linha {line.line_id}</p>
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{line.line_name}</h1>
              <StatusPill status={status} size="lg" />
              {detail && <p className="max-w-2xl text-ink">{detail}</p>}
              {line.status_since && !line.is_stale && (
                <p className="text-sm text-ink-2">Assim desde {formatDateTime(line.status_since)}</p>
              )}
            </div>
          </div>
          <LiveRefresh every={60} />
        </div>
        <dl className="grid grid-cols-2 border-t border-rule sm:grid-cols-4">
          <Stat label="Normal nas últimas 24 h" value={d1 ? formatPercent(d1.normal_ratio!) : "—"} />
          <Stat label="Normal em 7 dias" value={d7 ? formatPercent(d7.normal_ratio!) : "—"} />
          <Stat label="Normal em 30 dias" value={d30 ? formatPercent(d30.normal_ratio!) : "—"} />
          <Stat
            label="Ocorrências em 30 dias"
            value={String(d30?.incidents ?? 0)}
            hint={d30?.avg_incident_seconds ? `duração média ${formatDuration(d30.avg_incident_seconds)}` : undefined}
          />
        </dl>
      </header>
      <p className="-mt-3 text-xs text-ink-2">
        Fração do tempo observado em horário de operação.
        {since && ` Histórico desde ${formatDateTime(since)}; períodos mais longos contam só o que foi observado.`}
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 pt-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0 space-y-10">
          <Section
            title={short ? `Desde ${formatDateTime(weekFrom)}` : "Últimos 7 dias"}
            text={short ? "Histórico ainda curto: o NextSampa começou a registrar há pouco." : "Situação oficial, período a período."}
          >
            <div className="card p-4">
              <Timeline periods={week.periods} from={weekFrom} to={week.to} axis="days" height="md" />
            </div>
            <TimelineLegend />
          </Section>

          <Section title="Ocorrências" text="Falhas registradas, da mais recente para a mais antiga.">
            {incidents.length === 0 ? (
              <p className="card px-4 py-6 text-sm text-ink-2">
                Nenhuma falha registrada{since ? ` desde ${formatDay(since)}` : ""}.
              </p>
            ) : (
              <ol className="card divide-y divide-rule overflow-hidden">
                {incidents.map((incident) => {
                  const meta = STATUS[incident.worst_status];
                  return (
                    <li key={incident.incident_id} className="flex gap-3 px-4 py-4">
                      <StatusIcon icon={meta.icon} className={`mt-0.5 size-5 shrink-0 ${TONE_TEXT[meta.tone]}`} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <span className="font-semibold text-white">{meta.label}</span>
                          <span className="text-sm tabular-nums text-ink-2">
                            {formatDateTime(incident.started_at)}
                            {incident.is_ongoing ? " · em andamento" : ` · ${formatDuration(incident.duration_seconds)}`}
                          </span>
                        </div>
                        {(incident.first_detail_text ?? incident.first_status_text) && (
                          <p className="mt-1 text-sm leading-relaxed text-ink-2">
                            {incident.first_detail_text ?? incident.first_status_text}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Section>

          <Section title="Falhas por dia e horário" text={`Últimos ${HEATMAP_DAYS} dias, horário de São Paulo.`}>
            <div className="card p-4">
              <Heatmap cells={heatmap} days={HEATMAP_DAYS} />
            </div>
          </Section>
        </div>

        <aside className="order-first lg:order-none lg:sticky lg:top-20 lg:self-start">
          <Section title="Como está para quem está viajando" text="Avaliações anônimas dos últimos 30 minutos. Não é informação oficial.">
            <LineRatings
              lines={[{ id: line.line_id, name: line.line_name, color: line.color_hex }]}
              lineId={line.line_id}
              withSummary
            />
          </Section>
        </aside>
      </div>
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="border-rule px-5 py-4 even:border-l sm:border-l sm:first:border-l-0 [&:nth-child(n+3)]:border-t sm:[&:nth-child(n+3)]:border-t-0">
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums text-white">{value}</dd>
      {hint && <dd className="mt-0.5 text-xs text-ink-2">{hint}</dd>}
    </div>
  );
}
