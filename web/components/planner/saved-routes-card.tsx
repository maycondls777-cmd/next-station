"use client";

import { ArrowRight, Trash2 } from "lucide-react";
import type { Network } from "@/lib/network";
import { ROUTE_PREFERENCES } from "@/lib/routing";
import { usePlanner } from "./planner-context";
import { useSavedRoutes } from "./saved-routes";

export function SavedRoutesCard({ network }: { network: Network }) {
  const p = usePlanner()!;
  const { routes, remove } = useSavedRoutes();
  const name = (id: string) => network.stations[id]?.name ?? id;
  const valid = routes.filter((r) => network.stations[r.origin] && network.stations[r.destination]);

  return (
    <section className="card p-4" aria-labelledby="salvas-titulo">
      <h2 id="salvas-titulo" className="text-base font-semibold text-white">
        Rotas salvas
      </h2>
      {valid.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">Busque uma rota e toque em “Salvar”. Fica guardada só neste aparelho e dá para consultar o trajeto mesmo sem internet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-rule">
          {valid.map((r) => (
            <li key={`${r.origin}>${r.destination}`} className="flex items-center gap-2 py-2">
              <button
                type="button"
                onClick={() => void p.search({ origin: r.origin, destination: r.destination, preference: r.preference })}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
                  <span className="truncate">{name(r.origin)}</span>
                  <ArrowRight className="size-3.5 shrink-0 text-ink-2" aria-hidden="true" />
                  <span className="truncate">{name(r.destination)}</span>
                </span>
                <span className="text-xs text-ink-2">
                  {ROUTE_PREFERENCES[r.preference] ?? ""}
                  {r.snapshot && " · disponível offline"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => remove(r)}
                className="grid size-8 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink"
                aria-label={`Remover rota ${name(r.origin)} para ${name(r.destination)}`}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
