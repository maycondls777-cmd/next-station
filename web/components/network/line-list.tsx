"use client";

import { StatusIcon } from "@/components/icons";
import { TONE_TEXT } from "@/components/status";
import { STATUS } from "@/lib/status";
import type { LiveLine, Network } from "@/lib/network";
import { Chip } from "./network-search";

/** Lista de linhas; cada uma liga/desliga o filtro do mapa. */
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
        {activeLines.size > 0 && (
          <button type="button" onClick={onClear} className="text-xs font-medium text-[#2370cd] hover:underline">
            Mostrar todas
          </button>
        )}
      </div>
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
                  on ? "border-[#2370cd]/50 bg-[#2370cd]/[0.06]" : "border-transparent hover:bg-surface-2"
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
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
