"use client";

import { ArrowLeft, ArrowRight, Bus, ChevronRight, ExternalLink, LocateFixed, X } from "lucide-react";
import Link from "next/link";
import { OpenBadge, TransferRules } from "@/components/line-hours";
import { StatusPill } from "@/components/status";
import { transfersAt } from "@/lib/operating-hours";
import { BUS_CHECKED, busTerminalsAt } from "@/lib/bus-terminals";
import { isInterchange, neighbors, type LiveLine, type Network, type NetworkStation } from "@/lib/network";
import { StationReports } from "@/components/ratings/station-reports";
import type { PublicSupabase } from "@/lib/ratings";
import { NearbyButton } from "./nearby-dialog";
import { Chip } from "./network-search";

export function StationCard({
  station,
  network,
  live,
  onPickStation,
  onCenter,
  onClose,
  actions,
  supabase,
}: {
  station: NetworkStation;
  network: Network;
  /** Situação ao vivo por linha (só linhas com fonte de status). */
  live: Record<number, LiveLine>;
  onPickStation: (id: string) => void;
  onCenter: () => void;
  onClose: () => void;
  /** Botões extras (origem/destino do planejador). */
  actions?: React.ReactNode;
  supabase?: PublicSupabase;
}) {
  const interchange = isInterchange(station);
  const transfers = transfersAt(station.id, station.lines);
  const bus = busTerminalsAt(station.id);

  return (
    <article className="glass rounded-2xl" aria-labelledby={`st-${station.id}`}>
      <header className="flex items-start gap-3 border-b border-rule px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-2">
            {interchange ? `Integração · ${station.lines.length} linhas` : "Estação"}
          </p>
          <h2 id={`st-${station.id}`} className="mt-0.5 text-lg font-semibold leading-snug tracking-tight">
            {station.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1 grid size-8 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink"
          aria-label="Fechar estação"
        >
          <X className="size-4" />
        </button>
      </header>

      <ul className="divide-y divide-rule">
        {station.lines.map((lineId) => {
          const line = network.lines.find((l) => l.id === lineId)!;
          const { prev, next } = neighbors(line, station.id);
          const status = live[lineId];
          return (
            <li key={lineId} className="space-y-2 px-4 py-3">
              <div className="flex items-start gap-2.5">
                <Chip id={line.id} color={line.color} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-6">
                    Linha {line.id} – {line.name}
                    {line.operator && <span className="font-normal text-ink-2"> · {line.operator}</span>}
                  </p>
                  {status ? (
                    <StatusPill status={status.isStale ? null : status.status} />
                  ) : (
                    <p className="text-sm text-ink-2">Sem fonte pública de situação ao vivo</p>
                  )}
                  <div className="mt-1">
                    <OpenBadge lineId={line.id} />
                  </div>
                </div>
                <Link
                  href={`/linha/${line.id}`}
                  className="grid size-8 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink"
                  aria-label={`Detalhes da Linha ${line.id}`}
                  title="Detalhes da linha"
                >
                  <ChevronRight className="size-4" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-1.5 pl-[34px] text-xs">
                <Neighbor id={prev} network={network} onPick={onPickStation} dir="prev" />
                <Neighbor id={next} network={network} onPick={onPickStation} dir="next" />
              </div>
            </li>
          );
        })}
      </ul>

      {transfers.length > 0 && (
        <div className="border-t border-rule px-4 py-3">
          <TransferRules rules={transfers} />
        </div>
      )}

      {bus.length > 0 && (
        <div className="space-y-2 border-t border-rule px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-medium text-ink">
            <Bus className="size-4 text-brand-2" aria-hidden="true" />
            Integração com ônibus
          </p>
          <ul className="space-y-1.5 pl-6 text-sm text-ink">
            {bus.map((b) => (
              <li key={b.text}>{b.text}</li>
            ))}
          </ul>
          {[...new Map(bus.map((b) => [b.source.url ?? b.source.label, b.source])).values()].map((src) => (
            <p key={src.url ?? src.label} className="pl-6 text-xs text-ink-2">
              Fonte:{" "}
              {src.url ? (
                <a href={src.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 underline-offset-2 hover:text-ink hover:underline">
                  {src.label}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              ) : (
                src.label
              )}{" "}
              · {src.url ? "conferido" : "informado"} em {BUS_CHECKED.split("-").reverse().join("/")}
            </p>
          ))}
          {bus.some((b) => b.text.includes("tarifada")) && (
            <p className="pl-6 text-xs">
              <Link href="/tarifas#integracao" className="font-medium text-brand hover:underline">
                Como funciona a integração com ônibus
              </Link>
            </p>
          )}
        </div>
      )}

      {actions && <div className="border-t border-rule px-4 py-3">{actions}</div>}

      {supabase && (
        <div className="border-t border-rule px-4 py-3">
          <StationReports key={station.id} supabase={supabase} stationId={station.id} />
        </div>
      )}

      <footer className="flex flex-wrap gap-2 border-t border-rule px-4 py-3">
        <button
          type="button"
          onClick={onCenter}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rule px-2.5 text-sm font-medium hover:bg-surface-2"
        >
          <LocateFixed className="size-4" aria-hidden="true" />
          Centralizar
        </button>
        <NearbyButton station={station} />
        {station.wikidataId && <span className="ml-auto px-1 text-xs text-ink-2">Fonte: Wikidata</span>}
      </footer>
    </article>
  );
}

function Neighbor({
  id,
  network,
  onPick,
  dir,
}: {
  id: string | null;
  network: Network;
  onPick: (id: string) => void;
  dir: "prev" | "next";
}) {
  if (!id) {
    return <span className="inline-flex h-7 items-center rounded-md px-2 text-ink-2">Fim da linha</span>;
  }
  const name = network.stations[id]?.name ?? id;
  return (
    <button
      type="button"
      onClick={() => onPick(id)}
      className="inline-flex h-7 max-w-full items-center gap-1 rounded-md bg-surface-2 px-2 text-ink hover:bg-rule"
      aria-label={`${dir === "prev" ? "Estação anterior" : "Próxima estação"}: ${name}`}
    >
      {dir === "prev" && <ArrowLeft className="size-3 shrink-0" aria-hidden="true" />}
      <span className="truncate">{name}</span>
      {dir === "next" && <ArrowRight className="size-3 shrink-0" aria-hidden="true" />}
    </button>
  );
}
