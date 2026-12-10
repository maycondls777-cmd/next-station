"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { buildLayout, networkStats, type LiveLine, type Network } from "@/lib/network";
import { LineList } from "./line-list";
import { NetworkMap, type MapHandle } from "./network-map";
import { Chip, NetworkSearch } from "./network-search";
import { StationCard } from "./station-card";

/**
 * Explorador da rede metropolitana.
 *  - full: painel lateral (busca, estação, linhas), mapa e rodapé com números.
 *  - compact: só o mapa, para a página inicial, com link para o completo.
 */
export function NetworkExplorer({
  network,
  live,
  variant = "full",
  initialStation = null,
}: {
  network: Network;
  live: Record<number, LiveLine>;
  variant?: "full" | "compact";
  /** Estação aberta ao carregar (?estacao= na página completa). */
  initialStation?: string | null;
}) {
  const compact = variant === "compact";
  const layout = useMemo(() => buildLayout(network), [network]);
  const stats = useMemo(() => networkStats(network), [network]);
  const initial = initialStation && network.stations[initialStation] ? initialStation : null;
  const [selectedId, setSelectedId] = useState<string | null>(initial);
  const [activeLines, setActiveLines] = useState<ReadonlySet<number>>(new Set());
  const mapRef = useRef<MapHandle>(null);

  const select = useCallback(
    (id: string | null, focus = false) => {
      setSelectedId(id);
      if (id && focus) mapRef.current?.focusStation(id);
      if (!compact) {
        const url = new URL(window.location.href);
        if (id) url.searchParams.set("estacao", id);
        else url.searchParams.delete("estacao");
        window.history.replaceState(null, "", url);
      }
    },
    [compact],
  );

  const toggleLine = (id: number) => {
    const next = new Set(activeLines);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setActiveLines(next);
    if (next.has(id)) mapRef.current?.focusLine(id);
  };

  const showLine = (id: number) => {
    setActiveLines(new Set([id]));
    mapRef.current?.focusLine(id);
  };

  const showAll = () => {
    setActiveLines(new Set());
    mapRef.current?.reset();
  };

  const selected = selectedId ? network.stations[selectedId] : null;

  const map = (
    <NetworkMap
      network={network}
      layout={layout}
      selectedId={selectedId}
      activeLines={activeLines}
      onSelect={(id) => select(id)}
      initialFocus={initial}
      ref={mapRef}
      compact={compact}
    />
  );

  const announcement = selected
    ? `${selected.name} selecionada, ${selected.lines.length > 1 ? `integração de ${selected.lines.length} linhas` : `linha ${selected.lines[0]}`}.`
    : "";

  if (compact) {
    return (
      <section className="card overflow-hidden" aria-label="Mapa da rede metropolitana">
        <div className="h-[440px] border-b border-rule">{map}</div>
        <div className="min-h-14 px-4 py-3 text-sm" aria-live="polite">
          {selected ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="flex gap-1">
                {selected.lines.map((id) => (
                  <Chip key={id} id={id} color={network.lines.find((l) => l.id === id)!.color} />
                ))}
              </span>
              <span className="font-medium">{selected.name}</span>
              <Link
                href={`/rede?estacao=${selected.id}`}
                className="ml-auto inline-flex items-center gap-1 font-medium text-brand-2 hover:underline"
              >
                Detalhes da estação <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-ink-2">
                {stats.lines} linhas · {stats.stations} estações · {stats.interchanges} integrações
              </p>
              <Link href="/rede" className="inline-flex items-center gap-1 font-medium text-brand-2 hover:underline">
                Abrir mapa completo <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col lg:grid lg:h-[calc(100dvh-56px)] lg:min-h-[640px] lg:grid-cols-[380px_minmax(0,1fr)]">
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {/* No celular os blocos do painel se intercalam com o mapa (display: contents). */}
      <aside className="contents lg:flex lg:min-h-0 lg:flex-col lg:gap-5 lg:overflow-y-auto lg:border-r lg:border-rule lg:bg-surface-1 lg:p-5">
        <div className="order-1 space-y-4 px-4 pt-6 lg:order-none lg:p-0">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Mapa da rede</h1>
            <p className="mt-1 text-sm text-ink-2">
              Metrô e CPTM · {stats.lines} linhas · {stats.stations} estações · {stats.interchanges} integrações
            </p>
          </div>
          <NetworkSearch network={network} onPickStation={(id) => select(id, true)} onPickLine={showLine} />
        </div>

        <div className="order-3 px-4 pt-4 lg:order-none lg:p-0">
          {selected ? (
            <StationCard
              key={selected.id}
              station={selected}
              network={network}
              live={live}
              onPickStation={(id) => select(id, true)}
              onCenter={() => mapRef.current?.focusStation(selected.id)}
              onClose={() => select(null)}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-rule px-4 py-5 text-sm text-ink-2">
              Toque numa estação no mapa, ou busque pelo nome, para ver as linhas, a situação ao vivo, as estações vizinhas e
              o entorno.
            </div>
          )}
        </div>

        <div className="order-4 px-4 pb-8 pt-6 lg:order-none lg:p-0">
          <LineList network={network} live={live} activeLines={activeLines} onToggle={toggleLine} onClear={showAll} />
        </div>
      </aside>

      <section className="order-2 flex min-h-0 flex-col lg:order-none" aria-label="Mapa da rede">
        <div className="mx-4 mt-4 h-[62vh] min-h-[380px] overflow-hidden rounded-xl border border-rule lg:m-0 lg:h-auto lg:min-h-0 lg:flex-1 lg:rounded-none lg:border-0">
          {map}
        </div>
      </section>
    </div>
  );
}
