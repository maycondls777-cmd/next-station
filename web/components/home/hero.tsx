import Link from "next/link";
import { CollectorHealthNote } from "@/components/collector-health";
import { LiveRefresh } from "@/components/live-refresh";
import { LineBadge, TONE_BG } from "@/components/status";
import { TravelAdvice } from "@/components/travel-advice";
import { STATUS } from "@/lib/status";
import type { CollectorHealth, CurrentLine } from "@/lib/types";
import type { networkHeadline } from "./network-headline";

type NetLine = { id: number; name: string; color: string };

/**
 * Topo da página inicial: a resposta para "como está a rede agora?" é o
 * título. Embaixo, todas as linhas da rede com a situação oficial de cada uma
 * (ou "sem fonte ao vivo"), e os números da rede.
 */
export function HomeHero({
  head,
  health,
  lines,
  network,
  stats,
}: {
  head: ReturnType<typeof networkHeadline>;
  health: CollectorHealth;
  lines: CurrentLine[];
  network: NetLine[];
  stats: { lines: number; stations: number; interchanges: number };
}) {
  const live = new Map(lines.map((l) => [l.line_id, l]));
  return (
    <div className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-end lg:gap-12">
        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <LiveRefresh every={60} />
              <span className="text-sm text-ink-2">
                Metrô e CPTM · São Paulo
              </span>
            </div>
            <h1
              id="situacao-titulo"
              className="max-w-3xl text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.035em] text-balance text-strong sm:text-6xl"
            >
              {head.title}.
            </h1>
            {head.sub && (
              <p className="max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">
                {head.sub}
              </p>
            )}
          </div>

          <ul className="flex flex-wrap gap-2" aria-label="Linhas da rede">
            {network.map((l) => {
              const cur = live.get(l.id);
              const status = cur && !cur.is_stale ? cur.status : null;
              const label = cur
                ? status
                  ? STATUS[status].label
                  : "Sem leitura"
                : "Sem fonte ao vivo";
              const tone = status ? STATUS[status].tone : "muted";
              return (
                <li key={l.id}>
                  <Link
                    href={`/linha/${l.id}`}
                    title={`Linha ${l.id} – ${l.name}: ${label}`}
                    aria-label={`Linha ${l.id} – ${l.name}: ${label}`}
                    className="relative block rounded-md transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <LineBadge id={l.id} color={l.color} />
                    {cur && (
                      <span
                        className={`absolute -right-1 -top-1 size-2.5 rounded-full ring-2 ring-[#0a1636] ${TONE_BG[tone]}`}
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded-xl bg-[#0b1838] shadow-[0_20px_40px_-20px_rgb(0_0_0/0.6)] [&>section]:p-4">
          <TravelAdvice />
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-white/10 pt-5 text-sm sm:flex-row sm:items-center sm:justify-between">
        <CollectorHealthNote health={health} />
        <p className="font-mono text-[13px] tabular-nums text-ink-2">
          {stats.lines} linhas · {stats.stations} estações ·{" "}
          {stats.interchanges} integrações
        </p>
      </div>
    </div>
  );
}
