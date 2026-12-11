"use client";

import { Trash2 } from "lucide-react";
import type { Network } from "@/lib/network";
import { ROUTE_PREFERENCES } from "@/lib/routing";
import { usePlanner } from "./planner-context";
import { RouteStrip } from "./route-ticket";
import { useSavedRoutes } from "./saved-routes";

export function SavedRoutesCard({ network }: { network: Network }) {
  const p = usePlanner()!;
  const { routes, remove } = useSavedRoutes();
  const name = (id: string) => network.stations[id]?.name ?? id;
  const valid = routes.filter((r) => network.stations[r.origin] && network.stations[r.destination]);

  return (
    <section className="card p-4" aria-labelledby="salvas-titulo">
      <h2 id="salvas-titulo" className="text-base font-semibold text-strong">
        Rotas salvas
      </h2>
      {valid.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">Busque uma rota e toque em “Salvar”. Fica guardada só neste aparelho e dá para consultar o trajeto mesmo sem internet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {valid.map((r) => (
            <li key={`${r.origin}>${r.destination}`} className="ticket flex items-center gap-1 py-1 pl-1 pr-2" style={{ "--cut": "50%", "--notch": "6px" } as React.CSSProperties}>
              <button
                type="button"
                onClick={() => void p.search({ origin: r.origin, destination: r.destination, preference: r.preference })}
                className="min-w-0 flex-1 rounded-xl px-3 py-2 text-left hover:bg-surface-2/50"
                aria-label={`Buscar de novo: ${name(r.origin)} para ${name(r.destination)}`}
              >
                <RouteStrip
                  from={name(r.origin)}
                  to={name(r.destination)}
                  sub={[r.snapshot ? `${r.snapshot.minutes} min` : null, ROUTE_PREFERENCES[r.preference], r.snapshot ? "offline" : null]
                    .filter(Boolean)
                    .join(" · ")}
                />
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
