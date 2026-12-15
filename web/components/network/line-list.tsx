"use client";

import { Eye, EyeOff } from "lucide-react";
import { StatusIcon } from "@/components/icons";
import { TONE_TEXT } from "@/components/status";
import { STATUS } from "@/lib/status";
import type { LiveLine, Network } from "@/lib/network";
import { Chip } from "./network-search";

/** Lista de linhas; cada uma entra ou sai da seleção do mapa (várias ao mesmo tempo). */
export function LineList({
  network,
  live,
  activeLines,
  onToggle,
  onClear,
}: {
  network: Network;
  live: Record<number, LiveLine>;
  activeLines: ReadonlySet<number>;
  onToggle: (id: number) => void;
  onClear: () => void;
}) {
  return (
    <section aria-labelledby="linhas-titulo">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 id="linhas-titulo" className="text-[11px] font-medium uppercase tracking-wider text-ink-2">
          Linhas
        </h2>
        {activeLines.size > 0 ? (
          <button type="button" onClick={onClear} className="text-xs font-medium text-brand-2 hover:underline">
            Mostrar todas
          </button>
        ) : (
          <span className="text-xs text-ink-2">Escolha uma ou mais</span>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {activeLines.size > 0 ? `${activeLines.size} de ${network.lines.length} linhas no mapa.` : "Todas as linhas no mapa."}
      </p>
      <ul className="space-y-1">
        {network.lines.map((line) => {
          const on = activeLines.has(line.id);
          const first = network.stations[line.stations[0]]?.name;
          const last = network.stations[line.stations[line.stations.length - 1]]?.name;
          const status = live[line.id];
          const meta = status && !status.isStale && status.status ? STATUS[status.status] : null;
          return (
            <li key={line.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(line.id)}
                className={`flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  on ? "border-brand/60 bg-brand/15" : "border-transparent hover:bg-surface-2"
                }`}
              >
                <Chip id={line.id} color={line.color} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-medium leading-6">
                    {line.name}
                    {meta && (
                      <span title={meta.label} className="inline-flex">
                        <StatusIcon icon={meta.icon} className={`size-3.5 ${TONE_TEXT[meta.tone]}`} />
                        <span className="sr-only">{meta.label}</span>
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-ink-2">
                    {first} ↔ {last} · {line.stations.length} estações
                  </span>
                </span>
                {activeLines.size === 0 || on ? (
                  <Eye className={`mt-1 size-4 shrink-0 ${on ? "text-brand-2" : "text-ink-2"}`} aria-hidden="true" />
                ) : (
                  <EyeOff className="mt-1 size-4 shrink-0 text-ink-2/60" aria-hidden="true" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Faixa de linhas logo abaixo do mapa, no celular (a lista completa fica mais abaixo). */
export function LineChips({
  network,
  activeLines,
  onToggle,
  onClear,
}: {
  network: Network;
  activeLines: ReadonlySet<number>;
  onToggle: (id: number) => void;
  onClear: () => void;
}) {
  return (
    <div className="mx-4 mt-3 lg:hidden" role="group" aria-label="Escolher linhas no mapa">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        <button
          type="button"
          onClick={onClear}
          aria-pressed={activeLines.size === 0}
          className={`h-9 shrink-0 rounded-lg border px-3 text-xs font-medium ${
            activeLines.size === 0 ? "border-brand/60 bg-brand/15 text-ink" : "border-rule text-ink-2"
          }`}
        >
          Todas
        </button>
        {network.lines.map((line) => {
          const on = activeLines.has(line.id);
          return (
            <button
              key={line.id}
              type="button"
              aria-pressed={on}
              aria-label={`Linha ${line.id}-${line.name}`}
              onClick={() => onToggle(line.id)}
              className={`grid size-9 shrink-0 place-items-center rounded-lg border transition-opacity ${
                on ? "border-brand/70 bg-brand/15" : "border-rule"
              } ${activeLines.size > 0 && !on ? "opacity-45" : ""}`}
            >
              <Chip id={line.id} color={line.color} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
