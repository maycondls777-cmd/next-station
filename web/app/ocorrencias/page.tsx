import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Rss } from "lucide-react";
import { PageHero, Panel } from "@/components/page-shell";
import { AlertsCard } from "@/components/home/alerts-card";
import { IncidentTimeline } from "@/components/incident-timeline";
import { LineBadge } from "@/components/status";
import { getCollectorHealth, getCurrentLines, getIncidentsSince, getNetwork, getPeriodsForFeed } from "@/lib/data";
import { formatDay, formatTime } from "@/lib/format";
import { buildIncidentFeed, countByLine } from "@/lib/incident-feed";

export const metadata: Metadata = {
  title: "Ocorrências",
  description:
    "Registro de ocorrências nas linhas do Metrô e dos trens metropolitanos: falhas em andamento, atualizações da operadora e quanto tempo cada uma durou.",
  alternates: {
    canonical: "/ocorrencias",
    types: { "application/rss+xml": [{ url: "/ocorrencias/feed.xml", title: "Ocorrências · Nextsampa" }] },
  },
};

const DAYS = 30;

export default function IncidentsPage() {
  return (
    <>
      <PageHero
        width="max-w-6xl"
        kicker="Metrô e CPTM"
        title="Ocorrências"
        sub="Situação oficial informada pelas operadoras, registrada pelo Nextsampa a cada 2 minutos."
      />
      <Panel width="max-w-6xl">
        <Suspense fallback={<div className="card h-96 animate-pulse" />}>
          <Content />
        </Suspense>
      </Panel>
    </>
  );
}

async function Content() {
  const [lines, network, incidents, health] = await Promise.all([
    getCurrentLines(),
    getNetwork(),
    getIncidentsSince(DAYS),
    getCollectorHealth(),
  ]);
  const oldest = incidents.at(-1)?.started_at;
  const periods = oldest ? await getPeriodsForFeed([...new Set(incidents.map((i) => i.line_id))], oldest) : [];
  const days = buildIncidentFeed(incidents, periods, health.checkedAt);
  const counts = countByLine(incidents);
  const byId = Object.fromEntries(network.lines.map((l) => [l.id, { name: l.name, color: l.color }]));

  // A coleta começou há menos de 30 dias: diz desde quando conta.
  const windowStart = Date.parse(health.checkedAt) - DAYS * 86_400_000;
  const since = health.firstRunAt && Date.parse(health.firstRunAt) > windowStart ? health.firstRunAt : null;
  const periodLabel = since ? `desde ${formatDay(since)}` : `${DAYS} dias`;

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <AlertsCard lines={lines} />
        <section aria-labelledby="resumo-titulo" className="card px-4 py-4">
          <h2 id="resumo-titulo" className="text-sm font-semibold text-strong">
            Ocorrências por linha · {periodLabel}
          </h2>
          <ul className="mt-3 space-y-1.5">
            {lines.map((l) => (
              <li key={l.line_id}>
                <Link
                  href={`/linha/${l.line_id}`}
                  className="flex items-center gap-3 rounded-md py-0.5 text-sm transition hover:bg-surface-1 focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <LineBadge id={l.line_id} color={l.color_hex} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-ink">{l.line_name}</span>
                  <span className="tabular-nums text-ink-2">{counts[l.line_id] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-ink-2">
            Conta cada trecho contínuo em que a operadora informou falha. Linhas sem fonte pública ao vivo não aparecem aqui.
          </p>
        </section>
      </div>
      <section aria-labelledby="hist-titulo" className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="hist-titulo" className="text-lg font-semibold text-strong">
              Registro de ocorrências
            </h2>
            <p className="text-sm text-ink-2">
              {incidents.length} {incidents.length === 1 ? "ocorrência" : "ocorrências"} {since ? periodLabel : `nos últimos ${DAYS} dias`} ·
              atualizado às {formatTime(health.checkedAt)}
            </p>
          </div>
          <a
            href="/ocorrencias/feed.xml"
            className="inline-flex items-center gap-1.5 rounded-full border border-rule px-3 py-1.5 text-sm text-ink transition hover:bg-surface-1 focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Rss className="size-4" aria-hidden="true" />
            Assinar por RSS
          </a>
        </div>
        {days.length === 0 ? (
          <p className="card px-4 py-6 text-sm text-ink-2">Nenhuma falha registrada {since ? periodLabel : `nos últimos ${DAYS} dias`}.</p>
        ) : (
          <IncidentTimeline days={days} lines={byId} />
        )}
        <p className="text-xs leading-relaxed text-ink-2">
          Textos e situações reproduzem o que a operadora publicou no momento da leitura (quadro &ldquo;Direto do Metrô&rdquo; do Metrô de São
          Paulo, Motiva e site da{" "}
          <a href="https://www.tictrens.com.br/" rel="noopener" className="text-ink underline-offset-2 hover:underline">
            TIC Trens
          </a>
          ). Início e fim são a primeira leitura com e sem falha; com a coleta a cada 2 minutos, os horários podem variar em até
          2 minutos.
        </p>
      </section>
    </div>
  );
}
