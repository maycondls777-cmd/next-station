"use client";

import { Check, Loader2, Users } from "lucide-react";
import { useState } from "react";
import { LineBadge } from "@/components/status";
import {
  CROWDING,
  FLOW,
  RATING_COOLDOWN_MIN,
  RATING_MIN_SAMPLE,
  RATING_WINDOW_MIN,
  dominant,
  submitRating,
  type RatingSummary,
} from "@/lib/ratings";
import { useRatings } from "./ratings-provider";

export interface RatableLine {
  id: number;
  name: string;
  color: string;
}

type SendState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "error"; message: string };

const CLIENT_KEY = "nextsampa-client";

/** Identificador aleatório do aparelho, só para limitar avaliações repetidas. */
function clientId(): string {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

function errorMessage(reason: string, retryAfter?: number) {
  switch (reason) {
    case "too_soon":
      return `Você já avaliou esta linha agora há pouco. Tente de novo em ${Math.max(1, Math.ceil((retryAfter ?? 60) / 60))} min.`;
    case "too_many_from_network":
      return "Muitas avaliações desta rede para esta linha nos últimos minutos. Tente mais tarde.";
    case "unknown_line":
      return "Essa linha não está disponível para avaliação.";
    default:
      return "Não foi possível enviar a avaliação.";
  }
}

/**
 * Formulário "como está a linha agora?". Com `lineId`, avalia só essa linha
 * (página da linha); sem, pede a linha primeiro. `withSummary` mostra acima
 * o resumo dos últimos 30 minutos. Precisa de <RatingsProvider>.
 */
export function LineRatings({
  lines,
  lineId,
  withSummary = false,
}: {
  lines: RatableLine[];
  lineId?: number;
  withSummary?: boolean;
}) {
  const { supabase, summary: byLineOrNull, failed: loadError, reload: load } = useRatings();
  const [selected, setSelected] = useState<number | null>(lineId ?? null);
  const [crowding, setCrowding] = useState<number | null>(null);
  const [flow, setFlow] = useState<number | null>(null);
  const [send, setSend] = useState<SendState>({ kind: "idle" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (selected === null || crowding === null || flow === null) return;
    setSend({ kind: "sending" });
    try {
      const result = await submitRating(supabase, selected, crowding, flow, clientId());
      if (result.ok) {
        setSend({ kind: "sent" });
        setCrowding(null);
        setFlow(null);
        void load();
      } else {
        setSend({
          kind: "error",
          message: errorMessage(result.reason, "retry_after_s" in result ? result.retry_after_s : undefined),
        });
      }
    } catch {
      setSend({ kind: "error", message: "Sem conexão com o servidor. Tente de novo." });
    }
  }

  const summary = byLineOrNull;
  const byLine = byLineOrNull ?? new Map<number, RatingSummary>();
  const shown = lineId !== undefined ? lines.filter((l) => l.id === lineId) : lines.filter((l) => byLine.has(l.id));
  const selectedLine = lines.find((l) => l.id === selected);
  const ready = selected !== null && crowding !== null && flow !== null;

  const pickLine = lineId === undefined;
  let step = 0;

  return (
    <div className="grid gap-4">
      {withSummary && (
        <section className="card p-5 sm:p-6" aria-label={`Avaliações dos últimos ${RATING_WINDOW_MIN} minutos`}>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-strong">
              <Users className="size-4 text-brand-2" aria-hidden="true" />
              Últimos {RATING_WINDOW_MIN} minutos
            </h3>
            <span className="rounded-full border border-rule px-2 py-0.5 text-[11px] text-ink-2">Não oficial</span>
          </div>

          {summary === null && !loadError && <div className="h-16 animate-pulse rounded-lg bg-surface-2" aria-busy="true" />}
          {loadError && summary === null && <p className="text-sm text-ink-2">Não foi possível carregar as avaliações agora.</p>}
          {summary !== null && shown.length > 0 && (
            <ul className="space-y-3">
              {shown.map((l) => (
                <SummaryRow key={l.id} line={l} summary={byLine.get(l.id)} />
              ))}
            </ul>
          )}
        </section>
      )}
      <form onSubmit={submit} className="card space-y-6 p-5 sm:p-6" aria-label="Avaliar linha">
        {pickLine && (
          <fieldset>
            <Legend n={++step}>Em qual linha você está?</Legend>
            <div className="flex flex-wrap gap-2">
              {lines.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setSelected(l.id);
                    setSend({ kind: "idle" });
                  }}
                  aria-pressed={selected === l.id}
                  aria-label={`Linha ${l.id} – ${l.name}`}
                  title={`Linha ${l.id} – ${l.name}`}
                  className={`rounded-lg p-0.5 transition ${
                    selected === l.id
                      ? "ring-2 ring-strong ring-offset-2 ring-offset-surface-1"
                      : selected === null
                        ? "hover:scale-105"
                        : "opacity-45 hover:opacity-100"
                  }`}
                >
                  <LineBadge id={l.id} color={l.color} />
                </button>
              ))}
            </div>
            {selectedLine && (
              <p className="mt-2 text-sm text-ink-2">
                Linha {selectedLine.id} – <span className="text-ink">{selectedLine.name}</span>
              </p>
            )}
          </fieldset>
        )}

        <Question
          n={++step}
          legend="Como está a lotação do trem?"
          options={CROWDING}
          value={crowding}
          onChange={(v) => {
            setCrowding(v);
            setSend({ kind: "idle" });
          }}
        />
        <Question
          n={++step}
          legend="E a circulação?"
          options={FLOW}
          value={flow}
          onChange={(v) => {
            setFlow(v);
            setSend({ kind: "idle" });
          }}
        />

        <div className="space-y-3 border-t border-rule pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!ready || send.kind === "sending"}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-2 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-2"
            >
              {send.kind === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {selectedLine ? `Enviar avaliação da linha ${selectedLine.id}` : "Enviar avaliação"}
            </button>
            <p className="text-sm text-ink-2" role="status" aria-live="polite">
              {send.kind === "sent" && (
                <span className="inline-flex items-center gap-1 text-good">
                  <Check className="size-4" aria-hidden="true" /> Obrigado! Você pode avaliar esta linha de novo em {RATING_COOLDOWN_MIN} min.
                </span>
              )}
              {send.kind === "error" && <span className="text-critical">{send.message}</span>}
              {send.kind === "idle" && !ready && "Responda as perguntas para enviar."}
            </p>
          </div>
          <p className="text-xs leading-relaxed text-ink-2">
            Anônimo e sem cadastro. Para evitar votos repetidos guardamos só códigos cifrados do aparelho e da conexão
            (nunca o IP em si), apagados em 1 dia.
          </p>
        </div>
      </form>

    </div>
  );
}

function Legend({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <legend className="mb-3 flex items-center gap-2.5 text-[15px] font-semibold text-strong">
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-surface-2 text-xs tabular-nums text-ink-2" aria-hidden="true">
        {n}
      </span>
      {children}
    </legend>
  );
}

function Question({
  n,
  legend,
  options,
  value,
  onChange,
}: {
  n: number;
  legend: string;
  options: readonly { value: number; label: string; tone: string }[];
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <fieldset>
      <Legend n={n}>{legend}</Legend>
      <div className={`grid gap-2 ${options.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={value === o.value}
            className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm transition ${
              value === o.value
                ? "border-brand bg-brand/10 font-semibold text-strong"
                : "border-rule bg-surface text-ink-2 hover:border-ink-2/60 hover:text-ink"
            }`}
          >
            <span className={`size-2.5 shrink-0 rounded-full ${o.tone}`} aria-hidden="true" />
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function SummaryRow({ line, summary }: { line: RatableLine; summary?: RatingSummary }) {
  if (!summary || summary.total === 0) {
    return (
      <li className="flex items-center gap-3">
        <LineBadge id={line.id} color={line.color} />
        <span className="text-sm text-ink-2">Sem avaliações nos últimos {RATING_WINDOW_MIN} minutos.</span>
      </li>
    );
  }
  const crowd = dominant(CROWDING, summary);
  const fl = dominant(FLOW, summary);
  const few = summary.total < RATING_MIN_SAMPLE;
  return (
    <li className="flex items-start gap-3">
      <LineBadge id={line.id} color={line.color} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-sm font-medium">
            {crowd && `${crowd.option.label}`}
            {fl && ` · ${fl.option.label.toLowerCase()}`}
          </span>
          <span className="text-xs text-ink-2">
            {summary.total} {summary.total === 1 ? "avaliação" : "avaliações"}
            {few && " · poucas ainda"}
          </span>
        </div>
        <StackedBar options={CROWDING} summary={summary} label="Lotação" />
        <StackedBar options={FLOW} summary={summary} label="Circulação" />
      </div>
    </li>
  );
}

function StackedBar({
  options,
  summary,
  label,
}: {
  options: readonly { key: string; label: string; tone: string }[];
  summary: RatingSummary;
  label: string;
}) {
  const parts = options
    .map((o) => ({ ...o, count: Number(summary[o.key as keyof RatingSummary]) }))
    .filter((p) => p.count > 0);
  const text = parts.map((p) => `${p.label} ${p.count}`).join(", ");
  return (
    <div className="mt-1.5 flex items-center gap-2" title={`${label}: ${text}`}>
      <span className="w-16 shrink-0 text-[11px] text-ink-2">{label}</span>
      <div className="flex h-1.5 flex-1 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`${label}: ${text}`}>
        {parts.map((p) => (
          <span key={p.key} className={`${p.tone} h-full`} style={{ flexGrow: p.count }} />
        ))}
      </div>
    </div>
  );
}
