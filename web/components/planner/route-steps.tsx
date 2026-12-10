import { Footprints, Repeat2 } from "lucide-react";
import { Chip } from "@/components/network/network-search";
import type { RouteSearchStep } from "@/lib/route-search";

const fmtMin = (s: number) => `${Math.max(1, Math.round(s / 60))} min`;

/** Passo a passo de um trajeto (planejador e rotas salvas offline). */
export function RouteSteps({ steps, colorOf }: { steps: RouteSearchStep[]; colorOf: (lineId: number) => string }) {
  return (
    <ol className="space-y-1.5 text-sm">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-2">
          <span className="mt-0.5 shrink-0">
            {s.kind === "ride" && s.line !== null ? (
              <Chip id={s.line} color={colorOf(s.line)} small />
            ) : s.kind === "walk" ? (
              <Footprints className="size-4 text-ink-2" aria-hidden="true" />
            ) : (
              <Repeat2 className="size-4 text-ink-2" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1 leading-snug">
            {s.kind === "ride" && (
              <>
                {s.line !== null && <span className="sr-only">Linha {s.line}: </span>}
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
  );
}
