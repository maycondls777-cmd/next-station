"use client";

import { ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildLayout, formatLinesParam, networkStats, parseLinesParam, type LiveLine, type MapMode, type Network } from "@/lib/network";
import { usePlanner } from "@/components/planner/planner-context";
import { LineChips, LineList } from "./line-list";
import { NetworkMap, type MapHandle } from "./network-map";
import { Chip, NetworkSearch } from "./network-search";
import { NetworkSummary } from "./network-summary";
import { StationCard } from "./station-card";
import type { PublicSupabase } from "@/lib/ratings";

// O 3D (MapLibre) só é baixado quando a pessoa escolhe "3D".
const NetworkMap3D = dynamic(() => import("./network-map-3d"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-ink-2">Carregando mapa 3D…</div>,
});

type ViewMode = MapMode | "ruas" | "3d";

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
  mapClassName = "h-[440px]",
  supabase,
}: {
  network: Network;
  live: Record<number, LiveLine>;
  variant?: "full" | "compact";
  /** Estação aberta ao carregar (?estacao= na página completa). */
  initialStation?: string | null;
  /** Altura do mapa no modo compacto. */
  mapClassName?: string;
  /** Para os relatos de passageiros no cartão da estação (página completa). */
  supabase?: PublicSupabase;
}) {
  const compact = variant === "compact";
  const [mode, setMode] = useState<ViewMode>("schematic");
  const layoutMode: MapMode = mode === "schematic" ? "schematic" : "geographic";
  const layout = useMemo(() => buildLayout(network, layoutMode), [network, layoutMode]);
  const planner = usePlanner();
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

  // Linhas escolhidas: enquadra todas juntas e guarda em ?linhas= (página completa),
  // para o link abrir o mesmo recorte.
  const applyLines = useCallback(
    (next: ReadonlySet<number>) => {
      setActiveLines(next);
      const ids = network.lines.filter((l) => next.has(l.id)).flatMap((l) => l.stations);
      if (ids.length) mapRef.current?.focusStations(ids);
      else mapRef.current?.reset();
      if (!compact) {
        const url = new URL(window.location.href);
        const value = formatLinesParam(next);
        if (value) url.searchParams.set("linhas", value);
        else url.searchParams.delete("linhas");
        window.history.replaceState(null, "", url);
      }
    },
    [compact, network.lines],
  );

  useEffect(() => {
    if (compact) return;
    const ids = parseLinesParam(new URL(window.location.href).searchParams.get("linhas"), network.lines.map((l) => l.id));
    if (!ids.length) return;
    const t = setTimeout(() => applyLines(new Set(ids)), 0);
    return () => clearTimeout(t);
    // Só ao abrir a página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleLine = (id: number) => {
    const next = new Set(activeLines);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    applyLines(next);
  };

  const showLine = (id: number) => applyLines(new Set([id]));

  const showAll = () => applyLines(new Set());

  const selected = selectedId ? network.stations[selectedId] : null;

  // Nova rota (ou outra opção escolhida): enquadra o trajeto inteiro.
  const route = planner?.mapRoute ?? null;
  useEffect(() => {
    if (!route || route.rides.length + route.walks.length === 0) return;
    const ids = [...route.rides.flatMap((r) => r.stations), ...route.walks.flat()];
    const t = setTimeout(() => mapRef.current?.focusStations(ids), 0);
    return () => clearTimeout(t);
  }, [route, mode]);

  const map = (
    <div className="relative h-full">
      <ModeToggle mode={mode} onChange={setMode} />
      {compact && <NetworkSummary live={live} total={network.lines.length} />}
      {mode === "3d" || mode === "ruas" ? (
        <NetworkMap3D
          key={mode}
          flat={mode === "ruas"}
          network={network}
          live={live}
          activeLines={activeLines}
          selectedId={selectedId}
          onSelect={(id) => select(id)}
          route={route}
          ref={mapRef}
        />
      ) : (
        <NetworkMap
          network={network}
          layout={layout}
          selectedId={selectedId}
          activeLines={activeLines}
          onSelect={(id) => select(id)}
          initialFocus={initial}
          ref={mapRef}
          compact={compact}
          route={route}
          live={live}
        />
      )}
    </div>
  );

  const endpoints = selected && (
    <EndpointButtons
      stationId={selected.id}
      onOrigin={planner ? () => planner.setOrigin(selected.id) : undefined}
      onDestination={planner ? () => planner.setDestination(selected.id) : undefined}
    />
  );

  const announcement = selected
    ? `${selected.name} selecionada, ${selected.lines.length > 1 ? `integração de ${selected.lines.length} linhas` : `linha ${selected.lines[0]}`}.`
    : "";

  if (compact) {
    return (
      <section className="card overflow-hidden" aria-label="Mapa da rede metropolitana">
        <div className={`theme-dark ${mapClassName}`}>{map}</div>
        <div className="min-h-14 px-4 py-3 text-sm" aria-live="polite">
          {selected ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="flex gap-1">
                {selected.lines.map((id) => (
                  <Chip key={id} id={id} color={network.lines.find((l) => l.id === id)!.color} />
                ))}
              </span>
              <span className="font-medium">{selected.name}</span>
              {endpoints}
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
            <h1 className="text-2xl font-bold tracking-tight text-strong">Mapa da rede</h1>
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
              actions={endpoints}
              supabase={supabase}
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
        <div className="theme-dark mx-4 mt-4 h-[62vh] min-h-[380px] overflow-hidden rounded-2xl lg:m-0 lg:h-auto lg:min-h-0 lg:flex-1 lg:rounded-none lg:border-0">
          {map}
        </div>
        <LineChips network={network} activeLines={activeLines} onToggle={toggleLine} onClear={showAll} />
      </section>
    </div>
  );
}

const MODE_TITLE: Record<ViewMode, string> = {
  schematic: "Diagrama: centro ampliado, pontas comprimidas",
  geographic: "Posições reais, em escala",
  ruas: "Mapa com ruas e nomes, visto de cima",
  "3d": "Mapa 3D com ruas e prédios, posições reais",
};

function ModeToggle({ mode, onChange }: { mode: ViewMode; onChange: (m: ViewMode) => void }) {
  const opts: [ViewMode, string][] = [
    ["schematic", "Esquemático"],
    ["geographic", "Geográfico"],
    ["ruas", "Ruas"],
    ["3d", "3D"],
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Tipo de mapa"
      className="absolute left-3 top-3 z-10 flex rounded-lg border border-rule bg-surface-1/70 p-0.5 backdrop-blur-md backdrop-saturate-150 text-xs font-medium"
    >
      {opts.map(([m, label]) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          onClick={() => onChange(m)}
          className={`rounded-md px-2.5 py-1.5 transition-colors ${mode === m ? "bg-surface-2 text-strong" : "text-ink-2 hover:text-ink"}`}
          title={MODE_TITLE[m]}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** "Origem"/"Destino": no planejador da página, ou abre /rotas com a estação. */
function EndpointButtons({
  stationId,
  onOrigin,
  onDestination,
}: {
  stationId: string;
  onOrigin?: () => void;
  onDestination?: () => void;
}) {
  const cls = "inline-flex h-8 items-center rounded-md border border-rule px-2.5 text-xs font-medium hover:bg-surface-2";
  if (onOrigin && onDestination) {
    return (
      <span className="flex gap-1.5">
        <button type="button" className={cls} onClick={onOrigin}>
          Definir como origem
        </button>
        <button type="button" className={cls} onClick={onDestination}>
          Definir como destino
        </button>
      </span>
    );
  }
  return (
    <span className="flex gap-1.5">
      <Link className={cls} href={`/rotas?origem=${stationId}`}>
        Definir como origem
      </Link>
      <Link className={cls} href={`/rotas?destino=${stationId}`}>
        Definir como destino
      </Link>
    </span>
  );
}
