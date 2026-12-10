import type { Metadata } from "next";
import { MessageSquarePlus, ShieldCheck, Timer, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CollectorHealthNote } from "@/components/collector-health";
import { StatusIcon } from "@/components/icons";
import { LineCard } from "@/components/line-card";
import { LiveRefresh } from "@/components/live-refresh";
import { NetworkExplorer } from "@/components/network/network-explorer";
import { LineRatings } from "@/components/ratings/line-ratings";
import { RatingsProvider } from "@/components/ratings/ratings-provider";
import { LineBadge, TONE_TEXT } from "@/components/status";
import { TimelineLegend } from "@/components/timeline";
import { getCollectorHealth, getCurrentLines, getNetwork, getRecentPeriods } from "@/lib/data";
import { liveByLine } from "@/lib/network-live";
import { RATING_WINDOW_MIN } from "@/lib/ratings";
import { clampFrom } from "@/lib/status";
import { publicSupabase } from "@/lib/supabase";
import type { CollectorHealth, CurrentLine } from "@/lib/types";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const STALE_MS = 10 * 60_000;

export default function Home() {
  return (
    <RatingsProvider supabase={publicSupabase()}>
      <div className="mx-auto max-w-6xl space-y-16 px-4 pb-20 pt-8 sm:pt-12">
        <Suspense fallback={<OverviewSkeleton />}>
          <Overview />
        </Suspense>

        <section id="avaliar" className="scroll-mt-20" aria-labelledby="avaliar-titulo">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
            <div className="space-y-5 lg:pt-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-2">Avaliação dos passageiros</p>
              <h2 id="avaliar-titulo" className="text-3xl font-bold tracking-tight text-balance text-white">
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

        <section className="space-y-5" aria-labelledby="mapa-titulo">
          <div>
            <h2 id="mapa-titulo" className="text-2xl font-bold tracking-tight text-white">
              Mapa da rede
            </h2>
            <p className="mt-1 text-sm text-ink-2">Metrô e CPTM. Toque numa estação para ver linhas e integrações.</p>
          </div>
          <Suspense fallback={<div className="card h-[420px] animate-pulse" />}>
            <CompactMap />
          </Suspense>
        </section>
      </div>
    </RatingsProvider>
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

/** A manchete do topo: a resposta para "como está a rede agora?". */
function headline(lines: CurrentLine[], health: CollectorHealth) {
  const stale =
    !health.lastOkAt || new Date(health.checkedAt).getTime() - new Date(health.lastOkAt).getTime() > STALE_MS;
  if (stale) {
    return { tone: "warning" as const, icon: "question" as const, title: "Sem leitura recente das operadoras", sub: null };
  }
  const disrupted = lines.filter((l) => l.is_disruption && !l.is_stale);
  if (disrupted.length > 0) {
    return {
      tone: "warning" as const,
      icon: "slow" as const,
      title: disrupted.length === 1 ? "1 linha com problema agora" : `${disrupted.length} linhas com problema agora`,
      sub: `Atenção: ${disrupted.map((l) => `linha ${l.line_id}-${l.line_name}`).join(", ")}.`,
    };
  }
  const normal = lines.filter((l) => l.status === "normal" && !l.is_stale).length;
  const others = lines.filter((l) => l.status !== "normal" || l.is_stale);
  return {
    tone: "good" as const,
    icon: "check" as const,
    title: others.length === 0 ? "Todas as linhas em operação normal" : "Nenhuma falha na rede agora",
    sub:
      others.length === 0
        ? null
        : `${normal} de ${lines.length} linhas em operação normal; ${others
            .map((l) => `linha ${l.line_id} ${l.is_stale ? "sem leitura" : `em ${(l.status_label ?? "").toLowerCase()}`}`)
            .join(", ")}.`,
  };
}

async function Overview() {
  const [lines, health, recent, network] = await Promise.all([
    getCurrentLines(),
    getCollectorHealth(),
    getRecentPeriods(24),
    getNetwork(),
  ]);
  const head = headline(lines, health);
  const from = clampFrom(recent.from, health.firstRunAt);
  // Problemas primeiro; o resto na ordem das linhas.
  const sorted = [...lines].sort(
    (a, b) => Number(b.is_disruption && !b.is_stale) - Number(a.is_disruption && !a.is_stale) || a.line_id - b.line_id,
  );
  const monitored = new Set(lines.map((l) => l.line_id));
  const unmonitored = network.lines.filter((l) => !monitored.has(l.id));

  return (
    <section id="linhas" className="scroll-mt-20 space-y-6" aria-labelledby="rede-agora">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0 max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <LiveRefresh every={60} />
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-2">Metrô e CPTM · São Paulo</span>
          </div>
          <h1
            id="rede-agora"
            className="flex items-start gap-3 text-3xl font-bold tracking-tight text-balance text-white sm:text-[2.6rem] sm:leading-[1.1]"
          >
            <StatusIcon icon={head.icon} className={`mt-1 size-7 shrink-0 sm:mt-1.5 sm:size-9 ${TONE_TEXT[head.tone]}`} />
            {head.title}
          </h1>
          {head.sub && <p className="text-ink">{head.sub}</p>}
          <CollectorHealthNote health={health} />
        </div>
        <Link
          href="#avaliar"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-2"
        >
          <MessageSquarePlus className="size-4" aria-hidden="true" />
          Avaliar minha linha
        </Link>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
          <span>Barra de cada cartão: situação oficial nas últimas 24 h.</span>
          <TimelineLegend />
        </div>
        {unmonitored.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1">Ainda sem situação oficial:</span>
            {unmonitored.map((l) => (
              <LineBadge key={l.id} id={l.id} color={l.color} size="sm" />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

async function RatingForm() {
  const network = await getNetwork();
  const lines = network.lines.map((l) => ({ id: l.id, name: l.name, color: l.color }));
  return <LineRatings lines={lines} />;
}

async function CompactMap() {
  const [network, lines] = await Promise.all([getNetwork(), getCurrentLines()]);
  return <NetworkExplorer network={network} live={liveByLine(lines)} variant="compact" />;
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando a situação das linhas">
      <div className="space-y-3">
        <div className="h-6 w-48 animate-pulse rounded bg-surface-2" />
        <div className="h-11 w-full max-w-lg animate-pulse rounded bg-surface-2" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="card h-44 animate-pulse" />
        ))}
      </div>
    </div>
  );
}
