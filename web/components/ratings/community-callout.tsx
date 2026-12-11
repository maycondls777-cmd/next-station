"use client";

import { HeartHandshake, X } from "lucide-react";
import { useState } from "react";
import { LineBadge } from "@/components/status";
import { RATING_WINDOW_MIN } from "@/lib/ratings";
import { CrowdChip } from "./crowd-chip";
import { LineRatings, type RatableLine } from "./line-ratings";

/**
 * Chamada para os passageiros das linhas sem fonte oficial ao vivo: tocar na
 * linha em que está abre as duas perguntas (lotação e circulação) ali mesmo.
 * Usa as avaliações anônimas já existentes (rate_line). Precisa de <RatingsProvider>.
 */
export function CommunityCallout({ lines }: { lines: RatableLine[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (lines.length === 0) return null;
  const ids = lines.map((l) => l.id);
  const list = `${ids.slice(0, -1).join(", ")} e ${ids[ids.length - 1]}`;
  const current = lines.find((l) => l.id === open);

  return (
    <section className="card overflow-hidden" aria-labelledby="comunidade-titulo">
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-8">
        <div className="space-y-3">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand-2">
            <HeartHandshake className="size-4" aria-hidden="true" />
            Precisamos de você
          </p>
          <h2 id="comunidade-titulo" className="text-2xl font-bold tracking-tight text-balance text-strong">
            Está nas linhas {list}? Conte como está agora.
          </h2>
          <p className="text-sm text-ink-2">
            Ainda não temos a situação oficial ao vivo dessas linhas. Enquanto a liberação não sai, quem está no trem é a
            melhor fonte: toque na sua linha e responda em dois toques. O relato vale por {RATING_WINDOW_MIN} minutos, é
            anônimo e aparece para quem vai embarcar depois.
          </p>
          <p className="text-xs text-ink-2">Relato de passageiros, não informação oficial.</p>
        </div>

        <div className="space-y-3">
          <ul className="grid grid-cols-2 gap-2" aria-label="Linhas sem situação oficial ao vivo">
            {lines.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => setOpen(open === l.id ? null : l.id)}
                  aria-expanded={open === l.id}
                  aria-controls="comunidade-form"
                  className={`flex h-full w-full flex-wrap items-start gap-x-3 gap-y-1 rounded-xl border px-3 py-2.5 text-left transition sm:flex-nowrap ${
                    open === l.id ? "border-brand-2 bg-surface-2/60" : "border-rule hover:bg-surface-2/50"
                  }`}
                >
                  <LineBadge id={l.id} color={l.color} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-strong">
                      Linha {l.id} – {l.name}
                    </span>
                    <CrowdChip lineId={l.id} />
                  </span>
                  <span className="w-full shrink-0 pt-0.5 text-xs font-medium text-brand-2 sm:w-auto">{open === l.id ? "Fechar" : "Estou nela"}</span>
                </button>
              </li>
            ))}
          </ul>

          {current && (
            <div id="comunidade-form" className="relative">
              <button
                type="button"
                onClick={() => setOpen(null)}
                className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink"
                aria-label="Fechar avaliação"
              >
                <X className="size-4" />
              </button>
              <p className="sr-only" aria-live="polite">
                Avaliando a linha {current.id} – {current.name}
              </p>
              <LineRatings key={current.id} lines={[current]} lineId={current.id} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
