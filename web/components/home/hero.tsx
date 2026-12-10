import { CollectorHealthNote } from "@/components/collector-health";
import { StatusIcon } from "@/components/icons";
import { LiveRefresh } from "@/components/live-refresh";
import { TravelAdvice } from "@/components/travel-advice";
import { TONE_TEXT } from "@/components/status";
import type { CollectorHealth } from "@/lib/types";
import type { networkHeadline } from "./network-headline";

export function Hero({
  stats,
  head,
  health,
}: {
  stats: { lines: number; stations: number; interchanges: number };
  head: ReturnType<typeof networkHeadline>;
  health: CollectorHealth;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-2">Metrô e CPTM · São Paulo</p>
        <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-balance text-white sm:text-5xl xl:text-[2.75rem]">
          São Paulo em movimento.
        </h1>
        <p className="text-ink-2">Acompanhe a operação, planeje seus trajetos e receba alertas da rede metropolitana.</p>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-rule rounded-xl border border-rule">
        <Indicator value={stats.lines} label="linhas" />
        <Indicator value={stats.stations} label="estações" />
        <Indicator value={stats.interchanges} label="integrações" />
      </dl>

      <section className="card space-y-2 p-4" aria-labelledby="situacao-titulo">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-ink-2">Situação da rede</span>
          <LiveRefresh every={60} />
        </div>
        <h2 id="situacao-titulo" className="flex items-center gap-2 text-xl font-semibold text-white">
          <StatusIcon icon={head.icon} className={`size-6 shrink-0 ${TONE_TEXT[head.tone]}`} />
          {head.title}
        </h2>
        {head.sub && <p className="text-sm text-ink">{head.sub}</p>}
        <CollectorHealthNote health={health} />
      </section>

      <TravelAdvice />
    </div>
  );
}

function Indicator({ value, label }: { value: number; label: string }) {
  return (
    <div className="px-3 py-3 text-center">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="block text-2xl font-bold tabular-nums text-white">{value}</span>
        <span className="text-xs text-ink-2">{label}</span>
      </dd>
    </div>
  );
}
