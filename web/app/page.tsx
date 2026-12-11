import type { Metadata } from "next";
import { ShieldCheck, Timer, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { AlertsCard } from "@/components/home/alerts-card";
import { Hero, NetworkStats } from "@/components/home/hero";
import { PageHero, Panel } from "@/components/page-shell";
import { networkHeadline } from "@/components/home/network-headline";
import { Panorama } from "@/components/home/panorama";
import { LineCard } from "@/components/line-card";
import { NetworkExplorer } from "@/components/network/network-explorer";
import { PlannerProvider } from "@/components/planner/planner-context";
import { RoutePlanner } from "@/components/planner/route-planner";
import { SavedRoutesCard } from "@/components/planner/saved-routes-card";
import { CommunityCallout } from "@/components/ratings/community-callout";
import { LineRatings } from "@/components/ratings/line-ratings";
import { RatingsProvider } from "@/components/ratings/ratings-provider";
import { LineBadge } from "@/components/status";
import { TimelineLegend } from "@/components/timeline";
import { getAvailability, getCollectorHealth, getCurrentLines, getNetwork, getRecentPeriods } from "@/lib/data";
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
      <PageHero
        kicker="Metrô e CPTM · São Paulo"
        title="São Paulo em movimento."
        sub="Acompanhe a operação, planeje seus trajetos e receba alertas da rede metropolitana."
      >
        <Suspense fallback={<div className="mt-6 h-[74px] w-80 animate-pulse rounded-2xl bg-white/5" />}>
          <Stats />
        </Suspense>
      </PageHero>
      <Panel>
      <div className="space-y-14">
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
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-2">Avaliação dos passageiros</p>
              <h2 id="avaliar-titulo" className="text-3xl font-bold tracking-tight text-balance text-strong">
                Está no trem? Conte como está.
              </h2>
              <p className="text-ink-2">
                Duas perguntas rápidas. O resultado aparece no cartão da linha, para quem vai embarcar depois de você.
              </p>
              <ul className="space-y-3 text-sm">
                <Point icon={<Timer className="size-4" />}>Vale pelos últimos {RATING_WINDOW_MIN} minutos e some depois.</Point>
                <Point icon={<ShieldCheck className="size-4" />}>Anônimo, sem cadastro.</Point>
                <Point icon={<Users className="size-4" />}>Percepção de passageiros, não informação oficial.</Point>
              </ul>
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

async function Stats() {
  return <NetworkStats stats={networkStats(await getNetwork())} />;
}

/** Topo no formato do painel: apresentação, mapa e planejador lado a lado. */
async function Top() {
  const [network, lines, health] = await Promise.all([getNetwork(), getCurrentLines(), getCollectorHealth()]);
  return (
    <PlannerProvider network={network}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <div className="order-1 lg:order-none lg:col-span-2 xl:col-span-1">
          <Hero head={networkHeadline(lines, health)} health={health} />
        </div>
        <div className="order-3 min-w-0 lg:order-none">
          <NetworkExplorer
            network={network}
            live={liveByLine(lines)}
            variant="compact"
            mapClassName="h-[460px] lg:h-[640px]"
          />
        </div>
        <div className="order-2 space-y-4 lg:order-none">
          <RoutePlanner network={network} />
          <SavedRoutesCard network={network} />
          <AlertsCard lines={lines} />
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
  const [lines, health, recent, network, availability] = await Promise.all([
    getCurrentLines(),
    getCollectorHealth(),
    getRecentPeriods(24),
    getNetwork(),
    getAvailability(24),
  ]);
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
        <h2 id="linhas-titulo" className="text-2xl font-bold tracking-tight text-strong">
          Status das linhas
        </h2>
        <p className="mt-1 text-sm text-ink-2">Situação oficial das operadoras. Toque numa linha para ver horário, histórico e avisos.</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {sorted.map((line) => (
              <li key={line.line_id}>
                <LineCard
                  line={line}
                  periods={recent.periods.filter((p) => p.line_id === line.line_id)}
                  from={from}
                  to={recent.to}
                  now={health.checkedAt}
                />
              </li>
            ))}
          </ul>
          <div className="space-y-3 border-t border-rule pt-4 text-xs text-ink-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="hidden sm:inline">Barra de cada cartão: situação oficial nas últimas 24 h.</span>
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

function Point({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 text-ink">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-brand-2" aria-hidden="true">
        {icon}
      </span>
      {children}
    </li>
  );
}

async function RatingForm() {
  const network = await getNetwork();
  const lines = network.lines.map((l) => ({ id: l.id, name: l.name, color: l.color }));
  return <LineRatings lines={lines} />;
}

function TopSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[300px_minmax(0,1fr)_340px]" aria-busy="true" aria-label="Carregando">
      <div className="h-80 animate-pulse rounded-2xl bg-surface-1 lg:col-span-2 xl:col-span-1" />
      <div className="card h-[460px] animate-pulse lg:h-[640px]" />
      <div className="card h-96 animate-pulse" />
    </div>
  );
}
