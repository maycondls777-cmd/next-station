"use client";

import Link from "next/link";
import { brl } from "@/lib/fares";
import { ArrowDownUp, ArrowLeftRight, Bookmark, BookmarkCheck, Footprints, Loader2, Route, Search, ShieldCheck, TriangleAlert, Zap } from "lucide-react";
import type { Network } from "@/lib/network";
import type { RouteSearchOption } from "@/lib/route-search";
import { ROUTE_PREFERENCES, type RoutePreference } from "@/lib/routing";
import { Chip } from "@/components/network/network-search";
import { TravelAdvice } from "@/components/travel-advice";
import { usePlanner } from "./planner-context";
import { useSavedRoutes } from "./saved-routes";
import { RouteSteps } from "./route-steps";
import { StationPicker } from "./station-picker";
import { RouteStrip, transfersLabel } from "./route-ticket";

const PREF_ICON: Record<RoutePreference, typeof Zap> = {
  fastest: Zap,
  fewer_transfers: ArrowLeftRight,
  avoid_issues: ShieldCheck,
};

const SHORT_PREF: Record<RoutePreference, string> = {
  fastest: "Mais rápida",
  fewer_transfers: "Menos baldeações",
  avoid_issues: "Evitar ocorrências",
};

export function RoutePlanner({ network }: { network: Network }) {
  const p = usePlanner()!;
  const saved = useSavedRoutes();
  const canSearch = !!p.origin && !!p.destination && p.origin !== p.destination && p.status !== "loading";

  return (
    <section className="card p-4" aria-labelledby="planejar-titulo">
      <h2 id="planejar-titulo" className="flex items-center gap-2 text-base font-semibold text-strong">
        <Route className="size-5 text-brand-2" aria-hidden="true" />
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
            className="absolute -right-1 top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-rule bg-surface-1 text-ink-2 hover:text-strong disabled:opacity-40"
            aria-label="Inverter origem e destino"
            title="Inverter origem e destino"
          >
            <ArrowDownUp className="size-4" />
          </button>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-xs font-medium text-ink-2">Preferência</legend>
          <div className="grid grid-cols-3 gap-1 rounded-full border border-rule bg-surface/70 p-1">
            {(Object.keys(ROUTE_PREFERENCES) as RoutePreference[]).map((k) => (
              <label
                key={k}
                className={`flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-center text-[11px] font-semibold leading-tight transition has-focus-visible:ring-2 has-focus-visible:ring-focus ${
                  p.preference === k ? "bg-brand text-white shadow-sm" : "text-ink-2 hover:text-ink"
                }`}
              >
                <input
                  type="radio"
                  name="preferencia"
                  value={k}
                  checked={p.preference === k}
                  onChange={() => p.setPreference(k)}
                  className="sr-only"
                />
                {(() => {
                  const I = PREF_ICON[k];
                  return <I className="hidden size-3.5 shrink-0 sm:block" aria-hidden="true" />;
                })()}
                {SHORT_PREF[k]}
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="submit"
          disabled={!canSearch}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-2 disabled:cursor-not-allowed disabled:opacity-50"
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
            <TravelAdvice
              variant="planner"
              lineIds={p.result.options[p.selected]?.lines.map((l) => l.id) ?? []}
            />
            {p.result.options.length === 0 ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
                Nenhum caminho disponível agora
                {p.result.excludedLines.length > 0 &&
                  ` (fora de operação: ${p.result.excludedLines.map((l) => `linha ${l.id}`).join(", ")})`}
                .
              </p>
            ) : (
              <>
                <ul className="space-y-3" aria-label="Opções de trajeto">
                  {p.result.options.map((o, i) => (
                    <li key={i}>
                      <OptionCard option={o} network={network} from={p.result!.origin.name} to={p.result!.destination.name} selected={i === p.selected} onSelect={() => p.select(i)} />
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
                        onClick={() => {
                          if (isSaved) return saved.remove(r);
                          const res = p.result!;
                          const o = res.options[p.selected] ?? res.options[0];
                          saved.save({
                            ...r,
                            preference: res.preference,
                            snapshot: {
                              computedAt: new Date().toISOString(),
                              originName: res.origin.name,
                              destinationName: res.destination.name,
                              minutes: o.minutes,
                              transfers: o.transfers,
                              lines: o.lines.map((l) => ({ id: l.id, name: l.name, color: l.color })),
                              steps: o.steps,
                            },
                          });
                        }}
                        title={isSaved ? "Remover das rotas salvas" : "Salvar neste aparelho, também para ver sem internet"}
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
  from,
  to,
  selected,
  onSelect,
}: {
  option: RouteSearchOption;
  network: Network;
  from: string;
  to: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const stops = option.steps.reduce((n, s) => n + (s.kind === "ride" ? s.stops : 0), 0);
  return (
    <div className="ticket" data-selected={selected} style={{ "--cut": "116px" } as React.CSSProperties}>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`${option.labels.join(", ")}: ${option.minutes} minutos, ${transfersLabel(option.transfers)}`}
        className="block h-[116px] w-full rounded-t-2xl px-4 pt-3 text-left"
      >
        <span className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-brand-2">
          <span className="truncate">{option.labels.join(" · ")}</span>
          <span className="shrink-0 font-medium normal-case tracking-normal text-ink-2">
            {stops} {stops === 1 ? "parada" : "paradas"}
            {option.fare && <span className="ml-1.5 font-semibold tabular-nums text-strong">· {brl(option.fare.cents)}</span>}
          </span>
        </span>
        <span className="mt-1.5 block">
          <RouteStrip from={from} to={to} caption={`${option.minutes} min`} sub={transfersLabel(option.transfers)} />
        </span>
      </button>
      <span className="ticket-perf" aria-hidden="true" />
      <div className="space-y-2.5 px-4 pb-3 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-ink-2">Linhas</span>
          {option.lines.map((l) => (
            <Chip key={l.id} id={l.id} color={l.color} />
          ))}
          {option.lines.length === 0 && <Footprints className="size-4 text-ink-2" aria-label="A pé" />}
        </div>
        {selected && (
          <>
            <RouteSteps steps={option.steps} colorOf={(id) => network.lines.find((l) => l.id === id)?.color ?? "#888"} />
            {option.fare && <FareNote fare={option.fare} />}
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
          </>
        )}
      </div>
    </div>
  );
}

/** Valor da passagem do trajeto, com o Madrugador e as regras de horário. */
function FareNote({ fare }: { fare: NonNullable<RouteSearchOption["fare"]> }) {
  return (
    <div className="rounded-xl border border-rule bg-surface-1/60 px-3 py-2.5 text-xs">
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-medium text-ink">Passagem</span>
        <span className="text-sm font-semibold tabular-nums text-strong">{brl(fare.cents)}</span>
      </p>
      <p className="mt-0.5 text-ink-2">
        Uma tarifa para o trajeto todo nos trilhos. Com Bilhete Único entre 4h e 5h35: {brl(fare.earlyCents)}.
      </p>
      {fare.notes.map((n) => (
        <p key={n} className="mt-1 flex gap-1.5 text-warning">
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {n}
        </p>
      ))}
      <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
        <a
          href="https://www.boradetop.com.br/compra-qr-code"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-brand hover:underline"
        >
          Comprar bilhete QR Code
        </a>
        <Link href="/tarifas#comprar" className="font-medium text-brand hover:underline">
          Onde recarregar
        </Link>
        <Link href="/tarifas" className="font-medium text-brand hover:underline">
          Calcular o gasto do mês
        </Link>
      </p>
    </div>
  );
}
