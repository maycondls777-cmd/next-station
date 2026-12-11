"use client";

import { Users } from "lucide-react";
import { CROWDING, FLOW, RATING_MIN_SAMPLE, RATING_WINDOW_MIN, dominant } from "@/lib/ratings";
import { useRatings } from "./ratings-provider";

/** Resumo de uma linha em uma frase: "Cheia · lento · 5 avaliações". */
export function CrowdChip({ lineId, quiet = false }: { lineId: number; quiet?: boolean }) {
  const { summary } = useRatings();
  // Em listas, "sem avaliações" em toda linha vira ruído: mostra só quando há relato.
  if (quiet && (summary === null || !summary.get(lineId)?.total)) return null;
  if (summary === null) {
    return <span className="block h-5 w-40 animate-pulse rounded bg-surface-2" aria-hidden="true" />;
  }
  const s = summary.get(lineId);
  if (!s || s.total === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-ink-2">
        <Users className="size-3.5" aria-hidden="true" />
        Sem avaliações nos últimos {RATING_WINDOW_MIN} min
      </span>
    );
  }
  const crowd = dominant(CROWDING, s);
  const flow = dominant(FLOW, s);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 text-xs">
      <Users className="size-3.5 text-ink-2" aria-hidden="true" />
      <span className="sr-only">Passageiros, últimos {RATING_WINDOW_MIN} minutos:</span>
      {crowd && (
        <span className="inline-flex items-center gap-1 font-medium text-ink">
          <span className={`size-2 rounded-full ${crowd.option.tone}`} aria-hidden="true" />
          {crowd.option.label}
        </span>
      )}
      {flow && <span className="text-ink-2">· {flow.option.label.toLowerCase()}</span>}
      <span className="text-ink-2">
        · {s.total} {s.total === 1 ? "avaliação" : "avaliações"}
        {s.total < RATING_MIN_SAMPLE && " (poucas)"}
      </span>
    </span>
  );
}
