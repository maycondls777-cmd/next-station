"use client";

import { ArrowDownUp, Bookmark, BookmarkCheck, Footprints, Loader2, Repeat2, Search, TriangleAlert } from "lucide-react";
import type { Network } from "@/lib/network";
import type { RouteSearchOption } from "@/lib/route-search";
import { ROUTE_PREFERENCES, type RoutePreference } from "@/lib/routing";
import { Chip } from "@/components/network/network-search";
import { PeakNotice } from "@/components/peak-notice";
import { usePlanner } from "./planner-context";
import { useSavedRoutes } from "./saved-routes";
import { StationPicker } from "./station-picker";

const fmtMin = (s: number) => `${Math.max(1, Math.round(s / 60))} min`;

export function RoutePlanner({ network }: { network: Network }) {
  const p = usePlanner()!;
  const saved = useSavedRoutes();
  const canSearch = !!p.origin && !!p.destination && p.origin !== p.destination && p.status !== "loading";

  return (
    <section className="card p-4" aria-labelledby="planejar-titulo">
      <h2 id="planejar-titulo" className="text-base font-semibold text-white">
        Planejar rota
      </h2>
      <form
        className="mt-3 space-y-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSearch) void p.search();
        }}
      >
        <div className="relative space-y-2">
          <StationPicker network={network} label="Origem" marker="A" value={p.origin} onChange={p.setOrigin} />
          <StationPicker network={network} label="Destino" marker="B" value={p.destination} onChange={p.setDestination} />
          <button
            type="button"
            onClick={p.swap}
            disabled={!p.origin && !p.destination}
            className="absolute -right-1 top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-rule bg-surface-1 text-ink-2 hover:text-white disabled:opacity-40"
            aria-label="Inverter origem e destino"
            title="Inverter origem e destino"
          >
            <ArrowDownUp className="size-4" />
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-2">
          <span className="shrink-0">Preferência</span>
          <select
            value={p.preference}
            onChange={(e) => p.setPreference(e.target.value as RoutePreference)}
            className="h-9 min-w-0 flex-1 rounded-lg border border-rule bg-surface px-2 text-sm text-ink outline-none focus:border-brand-2"
          >
            {(Object.keys(ROUTE_PREFERENCES) as RoutePreference[]).map((k) => (
              <option key={k} value={k}>
                {ROUTE_PREFERENCES[k]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={!canSearch}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand text-sm font-semibold text-white transition hover:bg-brand-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {p.status === "loading" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
          Buscar rota
        </button>
        {p.origin && p.origin === p.destination && <p className="text-xs text-warning">Origem e destino são a mesma estação.</p>}
      </form>

      <div aria-live="polite" className="mt-3 empty:hidden">
        {p.status === "error" && <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-warning">{p.error}</p>}
        {p.status === "done" && p.result && (
          <div className="space-y-2">
            <PeakNotice variant="planner" />
            {p.result.options.length === 0 ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
                Nenhum caminho disponível agora
                {p.result.excludedLines.length > 0 &&
                  ` (fora de operação: ${p.result.excludedLines.map((l) => `linha ${l.id}`).join(", ")})`}
                .
              </p>
            ) : (
              <>
                <ul className="space-y-2" aria-label="Opções de trajeto">
                  {p.result.options.map((o, i) => (
                    <li key={i}>
                      <OptionCard option={o} network={network} selected={i === p.selected} onSelect={() => p.select(i)} />
                    </li>
                  ))}
                </ul>
                {p.result.excludedLines.length > 0 && (
                  <p className="text-xs text-warning">
                    Fora do cálculo por estarem sem operação: {p.result.excludedLines.map((l) => `linha ${l.id} (${l.status})`).join(", ")}.
                  </p>
                )}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] leading-snug text-ink-2">{p.result.notice}</p>
                  {(() => {
                    const r = { origin: p.result.origin.id, destination: p.result.destination.id };
                    const isSaved = saved.isSaved(r);
                    return (
                      <button
                        type="button"
                        onClick={() => (isSaved ? saved.remove(r) : saved.save({ ...r, preference: p.result!.preference }))}
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-rule px-2.5 text-xs font-medium hover:bg-surface-2"
                        aria-pressed={isSaved}
                      >
                        {isSaved ? <BookmarkCheck className="size-4 text-brand-2" aria-hidden="true" /> : <Bookmark className="size-4" aria-hidden="true" />}
                        {isSaved ? "Salva" : "Salvar"}
                      </button>
                    );
                  })()}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function OptionCard({
  option,
  network,
  selected,
  onSelect,
}: {
  option: RouteSearchOption;
  network: Network;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <div className={`rounded-xl border ${selected ? "border-brand-2 bg-surface-2/60" : "border-rule"}`}>
      <button type="button" onClick={onSelect} aria-pressed={selected} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-medium uppercase tracking-wider text-brand-2">{option.labels.join(" · ")}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1">
            {option.lines.map((l) => (
              <Chip key={l.id} id={l.id} color={l.color} />
            ))}
            {option.lines.length === 0 && <Footprints className="size-4 text-ink-2" aria-label="A pé" />}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-lg font-semibold tabular-nums text-white">{option.minutes} min</span>
          <span className="block text-xs text-ink-2">
            {option.transfers === 0 ? "sem baldeação" : option.transfers === 1 ? "1 baldeação" : `${option.transfers} baldeações`}
          </span>
        </span>
      </button>
      {selected && (
        <div className="space-y-2 border-t border-rule px-3 py-2.5">
          <ol className="space-y-1.5 text-sm">
            {option.steps.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-0.5 shrink-0">
                  {s.kind === "ride" && s.line !== null ? (
                    <Chip id={s.line} color={network.lines.find((l) => l.id === s.line)?.color ?? "#888"} small />
                  ) : s.kind === "walk" ? (
                    <Footprints className="size-4 text-ink-2" aria-hidden="true" />
                  ) : (
                    <Repeat2 className="size-4 text-ink-2" aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0 flex-1 leading-snug">
                  {s.kind === "ride" && (
                    <>
                      {s.from.name} → {s.to.name}
                      <span className="text-ink-2"> · {s.stops} {s.stops === 1 ? "parada" : "paradas"}</span>
                    </>
                  )}
                  {s.kind === "transfer" && <>Baldeação em {s.from.name}</>}
                  {s.kind === "walk" && (
                    <>
                      A pé: {s.from.name} → {s.to.name}
                    </>
                  )}
                </span>
                <span className="shrink-0 tabular-nums text-ink-2">{fmtMin(s.seconds)}</span>
              </li>
            ))}
          </ol>
          {option.warnings.length > 0 && (
            <ul className="space-y-1 text-xs text-warning">
              {option.warnings.map((w) => (
                <li key={w} className="flex gap-1.5">
                  <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                  {w}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
