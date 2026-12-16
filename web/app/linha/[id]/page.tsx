import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { IncidentList } from "@/components/incident-list";
import { Heatmap } from "@/components/heatmap";
import { LineHoursPanel, SourceLink } from "@/components/line-hours";
import { LineAlert } from "@/components/alerts/line-alert";
import { LiveRefresh } from "@/components/live-refresh";
import { toSnapshotLines } from "@/lib/offline-status";
import { LineRatings } from "@/components/ratings/line-ratings";
import { RatingsProvider } from "@/components/ratings/ratings-provider";
import { Panel } from "@/components/page-shell";
import { LineBadge, StatusPill } from "@/components/status";
import { Timeline, TimelineLegend } from "@/components/timeline";
import {
  getAvailability,
  getCollectorHealth,
  getCurrentLines,
  getHeatmap,
  getIncidents,
  getNetwork,
  getRecentPeriods,
} from "@/lib/data";
import type { NetworkLine } from "@/lib/network";
import { liveSourceForLine } from "@/lib/live-sources";
import { SOURCES } from "@/lib/operating-hours";
import { publicSupabase } from "@/lib/supabase";
import { formatDateTime, formatDay, formatDuration, formatPercent } from "@/lib/format";
import { clampFrom, usefulDetail } from "@/lib/status";
import type { Availability } from "@/lib/types";

// Linhas conhecidas: pré-renderizadas no build. Uma linha nova (ex.: 6) ainda
// abre pela URL, renderizada na primeira visita.
export function generateStaticParams() {
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17].map((id) => ({ id: String(id) }));
}

const HEATMAP_DAYS = 90;

export async function generateMetadata({ params }: PageProps<"/linha/[id]">): Promise<Metadata> {
  const { id } = await params;
  const line = (await getNetwork()).lines.find((l) => String(l.id) === id);
  const title = line ? `Linha ${line.id} – ${line.name}` : `Linha ${id}`;
  return {
    title,
    description: `${title}: situação atual, linha do tempo de 7 dias, ocorrências e mapa de calor por dia e horário.`,
    alternates: { canonical: `/linha/${id}` },
  };
}

export default function LinePage({ params }: PageProps<"/linha/[id]">) {
  return (
    <RatingsProvider supabase={publicSupabase()}>
      <div className="dot-band theme-dark h-20 sm:h-24" aria-hidden="true" />
      <Panel width="max-w-6xl">
        <div className="space-y-6">
          <Suspense fallback={<div className="card h-96 animate-pulse" />}>
            <LineDetail params={params} />
          </Suspense>
        </div>
      </Panel>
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
        <h2 className="text-lg font-semibold tracking-tight text-strong">{title}</h2>
        {text && <p className="mt-0.5 text-sm text-ink-2">{text}</p>}
      </div>
      {children}
    </section>
  );
}

async function LineDetail({ params }: { params: PageProps<"/linha/[id]">["params"] }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [network, lines, health, week, day, sevenDays, month, incidents, heatmap] = await Promise.all([
    getNetwork(),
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
  if (!line) {
    const unmonitored = network.lines.find((l) => l.id === id);
    if (!unmonitored) notFound();
    return <UnmonitoredLine line={unmonitored} />;
  }

  const d1 = ratioOf(day, id);
  const d7 = ratioOf(sevenDays, id);
  const d30 = ratioOf(month, id);
  const since = health.firstRunAt;
  const status = line.is_stale ? null : line.status;
  const detail = usefulDetail(line.detail_text, line.status_text);
  const source = liveSourceForLine(line.line_id);
  const weekFrom = clampFrom(week.from, since);
  const short = new Date(week.to).getTime() - new Date(weekFrom).getTime() < 6.5 * 24 * 3_600_000;

  return (
    <>
      <nav aria-label="Outras linhas" className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Link href="/#linhas" className="inline-flex items-center gap-1 text-sm text-ink-2 transition hover:text-strong">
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
                  l.line_id === id ? "ring-2 ring-strong ring-offset-2 ring-offset-surface" : "opacity-50 hover:opacity-100"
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
              <p className="text-sm font-medium text-ink-2">Linha {line.line_id}</p>
              <h1 className="text-3xl font-bold tracking-tight text-strong sm:text-4xl">{line.line_name}</h1>
              <StatusPill status={status} size="lg" />
              {detail && <p className="max-w-2xl text-ink">{detail}</p>}
              {line.status_since && !line.is_stale && (
                <p className="text-sm text-ink-2">Assim desde {formatDateTime(line.status_since)}</p>
              )}
              <p className="text-xs text-ink-2">
                Fonte:{" "}
                <a href={source.url} rel="noopener" className="text-ink underline-offset-2 hover:underline">
                  {source.name}
                </a>
              </p>
            </div>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end sm:text-right">
            <LiveRefresh every={60} snapshot={toSnapshotLines(lines)} />
            <LineAlert lineId={line.line_id} />
          </div>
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
              <IncidentList incidents={incidents} />
            )}
          </Section>

          <Section title="Falhas por dia e horário" text={`Últimos ${HEATMAP_DAYS} dias, horário de São Paulo.`}>
            <div className="card p-4">
              <Heatmap cells={heatmap} days={HEATMAP_DAYS} since={since} />
            </div>
          </Section>
        </div>

        <aside className="order-first space-y-8 lg:order-none lg:sticky lg:top-20 lg:self-start">
          <LineHoursPanel lineId={line.line_id} />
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
      <dd className="mt-1 text-2xl font-bold tabular-nums text-strong">{value}</dd>
      {hint && <dd className="mt-0.5 text-xs text-ink-2">{hint}</dd>}
    </div>
  );
}

/** Linha do cadastro sem fonte pública de situação ao vivo (CPTM e Linha 6). */
function UnmonitoredLine({ line }: { line: NetworkLine }) {
  const cptm = line.operator === "CPTM";
  return (
    <>
      <nav aria-label="Voltar">
        <Link href="/#linhas" className="inline-flex items-center gap-1 text-sm text-ink-2 transition hover:text-strong">
          <ArrowLeft className="size-4" aria-hidden="true" /> Todas as linhas
        </Link>
      </nav>
      <header className="card line-stripe p-5 pt-7 sm:p-7 sm:pt-9" style={{ "--line": line.color } as React.CSSProperties}>
        <div className="flex items-start gap-4">
          <LineBadge id={line.id} color={line.color} size="lg" />
          <div className="min-w-0 space-y-1.5">
            <p className="text-sm font-medium text-ink-2">
              Linha {line.id}
              {line.operator && ` · ${line.operator}`}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-strong sm:text-4xl">{line.name}</h1>
            <StatusPill status={null} size="lg" />
          </div>
        </div>
      </header>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-3 p-4" aria-labelledby="sem-fonte">
          <h2 id="sem-fonte" className="text-sm font-semibold text-strong">
            Por que não há situação ao vivo
          </h2>
          <p className="text-sm text-ink">
            O NextSampa só mostra a situação que lê de uma fonte pública do operador.{" "}
            {cptm
              ? "Para as linhas da CPTM ainda não há uma: o quadro do site é montado no navegador e bloqueia leitura automatizada, e não contornamos esse bloqueio. Para saber agora, use o site ou o aplicativo oficial da CPTM."
              : "Ainda não conectamos uma fonte do operador desta linha. Para saber agora, use os canais oficiais do operador."}
          </p>
          <p className="text-sm text-ink">
            A linha continua no mapa e no planejador de rotas, que a considera em operação normal.
          </p>
          <p className="text-sm text-ink">
            Pelo mesmo motivo, ainda não há alerta por notificação para esta linha.
          </p>
          {cptm && <SourceLink source={SOURCES.cptm} />}
        </section>
        <LineHoursPanel lineId={line.id} />
      </div>
      <section className="space-y-4" aria-labelledby="relatos-titulo">
        <div>
          <h2 id="relatos-titulo" className="text-lg font-semibold tracking-tight text-strong">
            Está na Linha {line.id} agora? Conte como está.
          </h2>
          <p className="mt-0.5 text-sm text-ink-2">
            Sem a situação oficial ao vivo, o relato de quem está no trem ajuda quem vai embarcar. Anônimo, vale por 30 minutos.
          </p>
        </div>
        <LineRatings lines={[{ id: line.id, name: line.name, color: line.color }]} lineId={line.id} withSummary />
      </section>
    </>
  );
}
