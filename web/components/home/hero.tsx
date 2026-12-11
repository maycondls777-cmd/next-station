import { CollectorHealthNote } from "@/components/collector-health";
import { StatusIcon } from "@/components/icons";
import { LiveRefresh } from "@/components/live-refresh";
import { TravelAdvice } from "@/components/travel-advice";
import { TONE_TEXT } from "@/components/status";
import type { CollectorHealth } from "@/lib/types";
import type { networkHeadline } from "./network-headline";

/** Coluna da situação da rede e do "quando ir", no painel da página inicial. */
export function Hero({ head, health }: { head: ReturnType<typeof networkHeadline>; health: CollectorHealth }) {
  return (
    <div className="flex flex-col gap-5">
      <section className="card space-y-2 p-4" aria-labelledby="situacao-titulo">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-ink-2">Situação da rede</span>
          <LiveRefresh every={60} />
        </div>
        <h2 id="situacao-titulo" className="flex items-center gap-2 text-xl font-semibold text-strong">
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

/** Números da rede, na faixa azul-marinho do topo. */
export function NetworkStats({ stats }: { stats: { lines: number; stations: number; interchanges: number } }) {
  return (
    <dl className="mt-6 inline-grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04]">
      <Indicator value={stats.lines} label="linhas" />
      <Indicator value={stats.stations} label="estações" />
      <Indicator value={stats.interchanges} label="integrações" />
    </dl>
  );
}

function Indicator({ value, label }: { value: number; label: string }) {
  return (
    <div className="px-5 py-3 text-center sm:px-7">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="block text-2xl font-bold tabular-nums text-strong">{value}</span>
        <span className="text-xs text-ink-2">{label}</span>
      </dd>
    </div>
  );
}
