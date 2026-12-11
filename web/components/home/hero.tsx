import Link from "next/link";
import { CollectorHealthNote } from "@/components/collector-health";
import { LiveRefresh } from "@/components/live-refresh";
import { LineBadge, TONE_BG } from "@/components/status";
import { TravelAdvice } from "@/components/travel-advice";
import { QuickLinks } from "./quick-links";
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
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:gap-12">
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
              className="max-w-3xl text-[2.6rem] font-bold leading-[1.02] tracking-[-0.04em] text-strong sm:text-6xl lg:text-[4.25rem]"
            >
              {head.lead}{" "}
              <span className={`block ${head.tone === "warning" ? "text-warning" : "text-brand-2"}`}>{head.accent}.</span>
            </h1>
            {head.sub && (
              <p className="max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">
                {head.sub}
              </p>
            )}
          </div>

          <div className="space-y-5">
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
          <CollectorHealthNote health={health} />
          </div>
        </div>
        <div className="rounded-2xl bg-[#0b1838]/80 shadow-[0_24px_48px_-24px_rgb(0_0_0/0.7)] backdrop-blur lg:mt-2">
          <TravelAdvice size="lg" />
        </div>
      </div>

      <QuickLinks stats={stats} />
    </div>
  );
}
