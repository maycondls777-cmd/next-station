"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Chip } from "@/components/network/network-search";
import { RouteSteps } from "./route-steps";
import { useSavedRoutes } from "./saved-routes";

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Rotas salvas com o trajeto guardado no aparelho: funciona sem internet. */
export function OfflineRoutes() {
  const { routes } = useSavedRoutes();
  const withSnapshot = routes.filter((r) => r.snapshot);
  const [open, setOpen] = useState(0);

  if (withSnapshot.length === 0) {
    return (
      <p className="text-sm text-ink-2">
        Nenhuma rota salva com trajeto neste aparelho. Com internet, busque uma rota no planejador e toque em “Salvar”: ela
        fica disponível aqui mesmo sem conexão.
      </p>
    );
  }

  return (
    <ul className="space-y-2 text-left">
      {withSnapshot.map((r, i) => {
        const s = r.snapshot!;
        const colorOf = (id: number) => s.lines.find((l) => l.id === id)?.color ?? "#888";
        const expanded = open === i;
        return (
          <li key={`${r.origin}>${r.destination}`} className="card">
            <button
              type="button"
              onClick={() => setOpen(expanded ? -1 : i)}
              aria-expanded={expanded}
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-medium text-strong">
                  <span className="truncate">{s.originName}</span>
                  <ArrowRight className="size-3.5 shrink-0 text-ink-2" aria-hidden="true" />
                  <span className="truncate">{s.destinationName}</span>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-1">
                  {s.lines.map((l) => (
                    <Chip key={l.id} id={l.id} color={l.color} small />
                  ))}
                  <span className="ml-1 text-xs text-ink-2">
                    ~{s.minutes} min · {s.transfers === 0 ? "sem baldeação" : `${s.transfers} baldeação${s.transfers > 1 ? "ões" : ""}`}
                  </span>
                </span>
              </span>
              <ChevronDown className={`size-4 shrink-0 text-ink-2 transition ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {expanded && (
              <div className="space-y-2 border-t border-rule px-4 py-3">
                <RouteSteps steps={s.steps} colorOf={colorOf} />
                <p className="text-[11px] text-ink-2">
                  Trajeto calculado em {when(s.computedAt)}. Sem internet não dá para saber a situação das linhas agora.
                </p>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
