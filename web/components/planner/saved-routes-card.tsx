"use client";

import { CircleCheck, Star, Trash2, TriangleAlert } from "lucide-react";
import { AlertToggle } from "@/components/alerts/alert-toggle";
import { useAlerts } from "@/components/alerts/alerts-provider";
import type { Network } from "@/lib/network";
import type { CurrentLine } from "@/lib/types";
import { ROUTE_PREFERENCES } from "@/lib/routing";
import { usePlanner } from "./planner-context";
import { RouteStrip } from "./route-ticket";
import { useSavedRoutes } from "./saved-routes";

/** Situação agora das linhas de uma rota salva (só as com fonte oficial). */
function RouteStatus({ ids, live }: { ids: number[]; live: Map<number, CurrentLine> }) {
  const known = ids.map((id) => live.get(id)).filter((l): l is CurrentLine => !!l && !l.is_stale && l.status !== null);
  const unknown = ids.filter((id) => !known.some((l) => l.line_id === id));
  const bad = known.filter((l) => l.is_disruption);
  if (!known.length) return null;
  return (
    <p className="flex basis-full items-start gap-1.5 px-3 pb-2 text-xs">
      {bad.length ? (
        <>
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" aria-hidden="true" />
          <span className="text-warning">{bad.map((l) => `Linha ${l.line_id}: ${l.status_label?.toLowerCase()}`).join(" · ")}</span>
        </>
      ) : (
        <>
          <CircleCheck className="mt-px size-3.5 shrink-0 text-good" aria-hidden="true" />
          <span className="text-ink-2">
            Sem ocorrência agora{unknown.length ? ` (linha ${unknown.join(", ")} sem fonte oficial)` : ""}
          </span>
        </>
      )}
    </p>
  );
}

export function SavedRoutesCard({ network, lines = [] }: { network: Network; lines?: CurrentLine[] }) {
  const p = usePlanner()!;
  const { routes, remove } = useSavedRoutes();
  const alerts = useAlerts();
  const live = new Map(lines.map((l) => [l.line_id, l]));
  const name = (id: string) => network.stations[id]?.name ?? id;
  const valid = routes.filter((r) => network.stations[r.origin] && network.stations[r.destination]);

  return (
    <section className="card p-4" aria-labelledby="salvas-titulo">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand-2">
          <Star className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="salvas-titulo" className="text-base font-semibold text-strong">
            Rotas salvas
          </h2>
          <p className="text-xs text-ink-2">
            {valid.length === 0 ? "Seus trajetos favoritos, também offline." : `${valid.length} ${valid.length === 1 ? "trajeto salvo" : "trajetos salvos"} neste aparelho.`}
          </p>
        </div>
      </div>
      {valid.length === 0 ? (
        <p className="mt-3 border-t border-rule pt-3 text-xs text-ink-2">Busque uma rota e toque em “Salvar”. Fica guardada só neste aparelho e dá para consultar o trajeto mesmo sem internet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {valid.map((r) => (
            <li key={`${r.origin}>${r.destination}`} className="ticket flex flex-wrap items-center gap-1 py-1 pl-1 pr-2" style={{ "--cut": "50%", "--notch": "6px" } as React.CSSProperties}>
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
              {r.snapshot && r.snapshot.lines.length > 0 && (
                <AlertToggle
                  compact
                  active={alerts.followsRoute(`${r.origin}>${r.destination}`)}
                  onToggle={() => alerts.toggleRoute(`${r.origin}>${r.destination}`, r.snapshot!.lines.map((l) => l.id))}
                  label={`da rota ${name(r.origin)} para ${name(r.destination)}`}
                />
              )}
              <button
                type="button"
                onClick={() => {
                  remove(r);
                  void alerts.dropRoute(`${r.origin}>${r.destination}`);
                }}
                className="grid size-8 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink"
                aria-label={`Remover rota ${name(r.origin)} para ${name(r.destination)}`}
              >
                <Trash2 className="size-4" />
              </button>
              {r.snapshot && <RouteStatus ids={r.snapshot.lines.map((l) => l.id)} live={live} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
