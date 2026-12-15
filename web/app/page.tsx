import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertsCard } from "@/components/home/alerts-card";
import { FareCard } from "@/components/home/fare-card";
import { HomeHero } from "@/components/home/hero";
import { PageHero, Panel } from "@/components/page-shell";
import { networkHeadline } from "@/components/home/network-headline";
import { Panorama } from "@/components/home/panorama";
import { LineRow } from "@/components/line-card";
import { NetworkExplorer } from "@/components/network/network-explorer";
import { PlannerProvider } from "@/components/planner/planner-context";
import { RoutePlanner } from "@/components/planner/route-planner";
import { SavedRoutesCard } from "@/components/planner/saved-routes-card";
import { CommunityCallout } from "@/components/ratings/community-callout";
import { LineRatings } from "@/components/ratings/line-ratings";
import { RatingsProvider } from "@/components/ratings/ratings-provider";
import { LineBadge } from "@/components/status";
import { TimelineLegend } from "@/components/timeline";
import { getAvailability, getCollectorHealth, getCurrentLines, getIncidentsSince, getNetwork, getRecentPeriods } from "@/lib/data";
import { formatDay } from "@/lib/format";
import { countByLine } from "@/lib/incident-feed";
import { liveByLine } from "@/lib/network-live";
import { networkStats } from "@/lib/network";
import { RATING_WINDOW_MIN } from "@/lib/ratings";
import { clampFrom } from "@/lib/status";
import { publicSupabase } from "@/lib/supabase";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <RatingsProvider supabase={publicSupabase()}>
      <PageHero width="max-w-[1600px]">
        <Suspense fallback={<HeroSkeleton />}>
          <HeroData />
        </Suspense>
      </PageHero>
      <Panel width="max-w-[1600px]">
      <div className="space-y-16 sm:space-y-20">
        <Suspense fallback={<TopSkeleton />}>
          <Top />
        </Suspense>

        <Suspense fallback={<div className="card h-96 animate-pulse" />}>
          <LinesSection />
        </Suspense>

        <Suspense fallback={<div className="card h-64 animate-pulse" />}>
          <CommunitySection />
        </Suspense>

        <section id="avaliar" className="scroll-mt-20" aria-labelledby="avaliar-titulo">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
            <div className="space-y-5 lg:pt-2">
              <h2 id="avaliar-titulo" className="text-3xl font-semibold tracking-[-0.03em] text-balance text-strong sm:text-4xl">
                Está no trem? Conte como está.
              </h2>
              <p className="text-ink-2">
                Duas perguntas rápidas. O resultado aparece no cartão da linha, para quem vai embarcar depois de você.
              </p>
              <dl className="board border-y border-rule text-sm">
                <Point term="Validade">Últimos {RATING_WINDOW_MIN} minutos; depois some.</Point>
                <Point term="Privacidade">Anônimo, sem cadastro.</Point>
                <Point term="Natureza">Percepção de passageiros, não informação oficial.</Point>
              </dl>
            </div>
            <Suspense fallback={<div className="card h-96 animate-pulse" />}>
              <RatingForm />
            </Suspense>
          </div>
        </section>
      </div>
      </Panel>
    </RatingsProvider>
  );
}

async function HeroData() {
  const [network, lines, health] = await Promise.all([getNetwork(), getCurrentLines(), getCollectorHealth()]);
  return (
    <HomeHero
      head={networkHeadline(lines, health)}
      health={health}
      lines={lines}
      network={network.lines.map((l) => ({ id: l.id, name: l.name, color: l.color }))}
      stats={networkStats(network)}
    />
  );
}

function HeroSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando">
      <div className="h-6 w-56 animate-pulse rounded-full bg-white/5" />
      <div className="h-16 max-w-xl animate-pulse rounded-2xl bg-white/5" />
      <div className="h-9 max-w-lg animate-pulse rounded-lg bg-white/5" />
    </div>
  );
}

/** Mapa da rede e, ao lado, planejador, "quando ir", rotas salvas e alertas. */
async function Top() {
  const [network, lines] = await Promise.all([getNetwork(), getCurrentLines()]);
  return (
    <PlannerProvider network={network}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="order-2 min-w-0 lg:order-none">
          <NetworkExplorer
            network={network}
            live={liveByLine(lines)}
            variant="compact"
            mapClassName="h-[460px] lg:h-[720px]"
          />
        </div>
        <div className="order-1 space-y-5 lg:order-none">
          <RoutePlanner network={network} />
          <SavedRoutesCard network={network} lines={lines} />
          <AlertsCard lines={lines} />
          <FareCard />
        </div>
      </div>
    </PlannerProvider>
  );
}

/** Linhas sem fonte oficial ao vivo: pede relatos dos passageiros. */
async function CommunitySection() {
  const [network, lines] = await Promise.all([getNetwork(), getCurrentLines()]);
  const monitored = new Set(lines.map((l) => l.line_id));
  const unmonitored = network.lines
    .filter((l) => !monitored.has(l.id))
    .map((l) => ({ id: l.id, name: l.name, color: l.color }));
  return <CommunityCallout lines={unmonitored} />;
}

async function LinesSection() {
  const [lines, health, recent, network, availability, incidents30] = await Promise.all([
    getCurrentLines(),
    getCollectorHealth(),
    getRecentPeriods(24),
    getNetwork(),
    getAvailability(24),
    getIncidentsSince(30),
  ]);
  const incidentCounts = countByLine(incidents30);
  // Coleta mais nova que a janela: diz desde quando conta.
  const countLabel =
    health.firstRunAt && Date.parse(health.firstRunAt) > Date.parse(health.checkedAt) - 30 * 86_400_000
      ? `desde ${formatDay(health.firstRunAt)}`
      : "em 30 dias";
  const from = clampFrom(recent.from, health.firstRunAt);
  // Problemas primeiro; o resto na ordem das linhas.
  const sorted = [...lines].sort(
    (a, b) => Number(b.is_disruption && !b.is_stale) - Number(a.is_disruption && !a.is_stale) || a.line_id - b.line_id,
  );
  const monitored = new Set(lines.map((l) => l.line_id));
  const unmonitored = network.lines.filter((l) => !monitored.has(l.id));
  const colors = Object.fromEntries(network.lines.map((l) => [l.id, l.color]));

  return (
    <section id="linhas" className="scroll-mt-20 space-y-5" aria-labelledby="linhas-titulo">
      <div>
        <h2 id="linhas-titulo" className="text-3xl font-semibold tracking-[-0.03em] text-strong">
          Status das linhas
        </h2>
        <p className="mt-1 text-sm text-ink-2">Situação oficial das operadoras. Toque numa linha para ver horário, histórico e avisos.</p>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <ul className="card board overflow-hidden p-0!">
            {sorted.map((line) => (
              <li key={line.line_id}>
                <LineRow
                  line={line}
                  periods={recent.periods.filter((p) => p.line_id === line.line_id)}
                  from={from}
                  to={recent.to}
                  now={health.checkedAt}
                  incidents={{ count: incidentCounts[line.line_id] ?? 0, label: countLabel }}
                />
              </li>
            ))}
          </ul>
          <div className="space-y-3 pt-1 text-xs text-ink-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="hidden sm:inline">Faixa de cada linha: situação oficial nas últimas 24 h.</span>
              <span className="hidden sm:contents"><TimelineLegend /></span>
            </div>
            {unmonitored.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1">Sem fonte pública de situação ao vivo (veja horário e canal oficial):</span>
                {unmonitored.map((l) => (
                  <Link
                    key={l.id}
                    href={`/linha/${l.id}`}
                    aria-label={`Linha ${l.id} – ${l.name}: horário e canal oficial`}
                    className="rounded-md transition hover:opacity-80"
                  >
                    <LineBadge id={l.id} color={l.color} size="sm" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="space-y-4">
          <Panorama availability={availability} colors={colors} />
        </div>
      </div>
    </section>
  );
}

function Point({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4 py-3">
      <dt className="text-ink-2">{term}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

async function RatingForm() {
  const network = await getNetwork();
  const lines = network.lines.map((l) => ({ id: l.id, name: l.name, color: l.color }));
  return <LineRatings lines={lines} />;
}

function TopSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]" aria-busy="true" aria-label="Carregando">
      <div className="card order-2 h-[460px] animate-pulse lg:order-none lg:h-[720px]" />
      <div className="card order-1 h-96 animate-pulse lg:order-none" />
    </div>
  );
}
