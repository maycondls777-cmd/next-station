import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { CollectorHealthNote } from "@/components/collector-health";
import { LiveRefresh } from "@/components/live-refresh";
import { LineBadge, TONE_BG } from "@/components/status";
import { TravelAdvice } from "@/components/travel-advice";
import { toSnapshotLines } from "@/lib/offline-status";
import { STATUS } from "@/lib/status";
import type { CollectorHealth, CurrentLine } from "@/lib/types";
import type { networkHeadline } from "./network-headline";
import { QuickLinks } from "./quick-links";
import { TrainArt } from "./train-art";
import { TrainArtStage } from "./train-art-stage";

type NetLine = { id: number; name: string; color: string };

/**
 * Topo da página inicial, em três colunas no desktop: a resposta para "como
 * está a rede agora?" com a situação de cada linha; a ilustração; e o "quando
 * ir". Embaixo, os atalhos para as páginas e os números da rede.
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
    <div className="space-y-10">
      <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-10 2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)_440px] 2xl:gap-6">
        <div className="relative z-10 space-y-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <LiveRefresh every={60} snapshot={toSnapshotLines(lines)} />
              <span className="text-sm text-ink-2">Metrô e CPTM · São Paulo</span>
            </div>
            <h1
              id="situacao-titulo"
              className="text-[2.6rem] font-bold leading-[1.02] tracking-[-0.04em] text-strong sm:text-6xl 2xl:text-[4.25rem]"
            >
              {head.lead}{" "}
              <span className={`block ${head.tone === "warning" ? "text-warning" : "bg-gradient-to-r from-[#4d8dff] to-[#7fb0ff] bg-clip-text text-transparent"}`}>
                {head.accent}.
              </span>
            </h1>
            {head.sub && <p className="max-w-xl text-base leading-relaxed text-ink-2 sm:text-lg">{head.sub}</p>}
          </div>

          <div className="space-y-4">
            <ul className="flex flex-wrap gap-1.5 sm:gap-2 2xl:w-max 2xl:flex-nowrap" aria-label="Linhas da rede">
              {network.map((l) => {
                const cur = live.get(l.id);
                const status = cur && !cur.is_stale ? cur.status : null;
                const label = cur ? (status ? STATUS[status].label : "Sem leitura") : "Sem fonte ao vivo";
                const tone = status ? STATUS[status].tone : "muted";
                return (
                  <li key={l.id}>
                    <Link
                      href={`/linha/${l.id}`}
                      title={`Linha ${l.id} – ${l.name}: ${label}`}
                      aria-label={`Linha ${l.id} – ${l.name}: ${label}`}
                      className="relative block rounded-lg transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      <LineBadge id={l.id} color={l.color} size="hero" />
                      {cur && (
                        <span
                          className={`absolute -right-1 -top-1 size-3 rounded-full ring-2 ring-[#0a1636] ${TONE_BG[tone]}`}
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-start gap-2">
              <RefreshCw className="mt-0.5 size-4 shrink-0 text-brand-2" aria-hidden="true" />
              <CollectorHealthNote health={health} />
            </div>
          </div>

          {/* Ilustração em telas menores: um quadro largo abaixo das linhas. */}
          <TrainArtStage className="pointer-events-none relative -mx-4 aspect-[16/10] max-h-80 overflow-hidden sm:mx-0 sm:rounded-2xl sm:ring-1 sm:ring-white/5 2xl:hidden">
            <TrainArt idPrefix="m-" crop className="h-full w-full" />
          </TrainArtStage>
        </div>

        {/* Ilustração: só em telas bem largas, entre o título e o "quando ir". */}
        <div className="pointer-events-none relative hidden 2xl:block" aria-hidden="true">
          <TrainArtStage className="absolute -inset-x-16 -top-10 bottom-0">
            <TrainArt idPrefix="d-" className="h-full w-full" />
          </TrainArtStage>
        </div>

        <div className="relative z-10 self-start rounded-2xl bg-[#0b1838]/85 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.8)] ring-1 ring-white/5 backdrop-blur-md">
          <TravelAdvice size="lg" />
        </div>
      </div>

      <QuickLinks stats={stats} />
    </div>
  );
}
