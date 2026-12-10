import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Wordmark } from "@/components/brand";
import { CollectorHealthNote } from "@/components/collector-health";
import { FeatureIcon, type FeatureIconName } from "@/components/feature-icon";
import { LiveRefresh } from "@/components/live-refresh";
import { NetworkExplorer } from "@/components/network/network-explorer";
import { LineRatings } from "@/components/ratings/line-ratings";
import { LineBadge, StatusPill } from "@/components/status";
import { Tilt } from "@/components/tilt";
import { Timeline, TimelineLegend } from "@/components/timeline";
import { getCollectorHealth, getCurrentLines, getNetwork, getRecentPeriods } from "@/lib/data";
import { formatAgo, formatTime } from "@/lib/format";
import { liveByLine } from "@/lib/network-live";
import { publicSupabase } from "@/lib/supabase";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const FEATURES: { icon: FeatureIconName; title: string; text: string; href: string }[] = [
  { icon: "status", title: "Status da rede", text: "Situação oficial de cada linha, lida a cada 2 minutos", href: "#situacao" },
  { icon: "map", title: "Mapa da rede", text: "Linhas, estações e integrações do Metrô e da CPTM", href: "/rede" },
  { icon: "ratings", title: "Avalie sua linha", text: "Lotação e circulação contadas por quem está no trem", href: "#avaliacoes" },
  { icon: "history", title: "Histórico", text: "7 dias, ocorrências e mapa de calor de cada linha", href: "#situacao" },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 pb-16 pt-10">
      <section className="relative overflow-hidden rounded-3xl border border-rule bg-[radial-gradient(120%_120%_at_100%_0%,#123a86_0%,#0a1430_45%,#050b1c_100%)] px-6 py-10 sm:px-10 sm:py-14">
        <HeroLines />
        <div className="relative space-y-5">
          <h1>
            <span className="sr-only">NextSampa: Metrô e CPTM em tempo real</span>
            <span aria-hidden="true">
              <Wordmark size="xl" />
            </span>
          </h1>
          <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.2em] text-ink-2 sm:text-sm sm:tracking-[0.35em]">
            <span className="h-5 w-px bg-brand" aria-hidden="true" />
            Metrô e CPTM em tempo real
          </p>
          <LiveRefresh every={60} />
        </div>
      </section>

      <nav aria-label="Funções" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <Tilt key={f.title} className="glass rounded-2xl">
            <Link href={f.href} className="flex h-full flex-col gap-3 rounded-2xl p-4 sm:gap-4 sm:p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2">
              <FeatureIcon name={f.icon} className="size-12 sm:size-16" />
              <span className="tilt-pop">
                <span className="block text-base font-semibold tracking-tight text-white sm:text-lg">{f.title}</span>
                <span className="mt-1 block text-xs text-ink-2 sm:text-sm">{f.text}</span>
              </span>
            </Link>
          </Tilt>
        ))}
      </nav>

      <section id="situacao" className="scroll-mt-20 space-y-5">
        <SectionTitle icon="status" title="Situação das linhas" text="Metrô de São Paulo e linhas 8 e 9, agora e nas últimas 24 horas. Fonte oficial das operadoras." />
        <Suspense fallback={<BoardSkeleton />}>
          <Board />
        </Suspense>
      </section>

      <section id="avaliacoes" className="scroll-mt-20 space-y-5">
        <SectionTitle
          icon="ratings"
          title="Como está a linha agora?"
          text="Lotação e circulação na visão de quem está viajando, nos últimos 30 minutos. Não é informação oficial."
        />
        <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-surface-2" />}>
          <Ratings />
        </Suspense>
      </section>

      <section className="space-y-5">
        <SectionTitle icon="map" title="Mapa da rede" text="Toque numa estação para ver linhas, integrações e situação." />
        <Suspense fallback={<div className="h-[420px] animate-pulse rounded-2xl bg-surface-2" />}>
          <CompactMap />
        </Suspense>
      </section>
    </div>
  );
}

function SectionTitle({ icon, title, text }: { icon: FeatureIconName; title: string; text: string }) {
  return (
    <div className="flex items-center gap-4">
      <FeatureIcon name={icon} className="size-11" />
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">{title}</h2>
        <p className="mt-0.5 text-sm text-ink-2">{text}</p>
      </div>
    </div>
  );
}

/** Traçados decorativos do topo, no espírito da marca. */
function HeroLines() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-60" viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="hero-line" x1="0" x2="1">
          <stop offset="0" stopColor="#1f6bff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#1f6bff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#4d8dff" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path d="M-20 360 L420 360 Q450 360 470 340 L640 170 Q660 150 690 150 L1220 150" fill="none" stroke="url(#hero-line)" strokeWidth="2" />
      <path d="M760 440 L900 300 Q920 280 950 280 L1220 280" fill="none" stroke="url(#hero-line)" strokeWidth="2" />
      <path d="M-20 60 L240 60 Q270 60 290 40 L340 -10" fill="none" stroke="#1f6bff" strokeOpacity="0.25" strokeWidth="1.5" />
    </svg>
  );
}

async function Ratings() {
  const network = await getNetwork();
  const lines = network.lines.map((l) => ({ id: l.id, name: l.name, color: l.color }));
  return <LineRatings supabase={publicSupabase()} lines={lines} />;
}

async function CompactMap() {
  const [network, lines] = await Promise.all([getNetwork(), getCurrentLines()]);
  return <NetworkExplorer network={network} live={liveByLine(lines)} variant="compact" />;
}

// Detalhe que só repete a situação ("Situação Normal") não acrescenta nada.
function usefulDetail(detail: string | null, statusText: string | null) {
  if (!detail) return null;
  const d = detail.toLowerCase();
  if (d === statusText?.toLowerCase() || d === "situação normal" || d === "operação normal") return null;
  return detail;
}

async function Board() {
  const [lines, health, recent] = await Promise.all([getCurrentLines(), getCollectorHealth(), getRecentPeriods(24)]);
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

      <ul className="glass divide-y divide-rule overflow-hidden rounded-2xl">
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
                    <div className="font-medium text-white">{line.line_name}</div>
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
    </>
  );
}

function BoardSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Carregando situação das linhas">
      <div className="h-6 w-64 animate-pulse rounded bg-surface-2" />
      <div className="h-[420px] animate-pulse rounded-2xl bg-surface-2" />
    </div>
  );
}
