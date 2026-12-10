"use client";

import { Check, Loader2, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { LineBadge } from "@/components/status";
import {
  CROWDING,
  FLOW,
  RATING_COOLDOWN_MIN,
  RATING_MIN_SAMPLE,
  RATING_WINDOW_MIN,
  dominant,
  fetchRatingSummary,
  submitRating,
  type PublicSupabase,
  type RatingSummary,
} from "@/lib/ratings";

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
const REFRESH_MS = 30_000;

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
 * Avaliação dos passageiros ("como está a linha agora?") e o resumo dos
 * últimos 30 minutos. Com `lineId`, mostra só uma linha (página da linha).
 */
export function LineRatings({
  supabase,
  lines,
  lineId,
}: {
  supabase: PublicSupabase;
  lines: RatableLine[];
  lineId?: number;
}) {
  const [summary, setSummary] = useState<RatingSummary[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<number | null>(lineId ?? null);
  const [crowding, setCrowding] = useState<number | null>(null);
  const [flow, setFlow] = useState<number | null>(null);
  const [send, setSend] = useState<SendState>({ kind: "idle" });

  const load = useCallback(async () => {
    try {
      setSummary(await fetchRatingSummary(supabase));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [supabase]);

  useEffect(() => {
    let alive = true;
    const run = () => {
      if (alive && document.visibilityState === "visible") void load();
    };
    const first = setTimeout(run, 0);
    const timer = setInterval(run, REFRESH_MS);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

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

  const byLine = new Map((summary ?? []).map((s) => [s.line_id, s]));
  const shown = lineId !== undefined ? lines.filter((l) => l.id === lineId) : lines.filter((l) => byLine.has(l.id));
  const selectedLine = lines.find((l) => l.id === selected);
  const ready = selected !== null && crowding !== null && flow !== null;

  return (
    <div className={`grid gap-4 ${lineId === undefined ? "lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]" : ""}`}>
      <form onSubmit={submit} className="glass space-y-5 rounded-2xl p-5" aria-label="Avaliar linha">
        {lineId === undefined && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Em qual linha você está?</legend>
            <div className="flex flex-wrap gap-1.5">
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
                  className={`rounded-lg p-0.5 transition ${
                    selected === l.id ? "ring-2 ring-brand-2 ring-offset-2 ring-offset-surface-1" : "opacity-80 hover:opacity-100"
                  }`}
                >
                  <LineBadge id={l.id} color={l.color} />
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <Question
          legend="Lotação do trem"
          options={CROWDING}
          value={crowding}
          onChange={(v) => {
            setCrowding(v);
            setSend({ kind: "idle" });
          }}
        />
        <Question
          legend="Como está a circulação"
          options={FLOW}
          value={flow}
          onChange={(v) => {
            setFlow(v);
            setSend({ kind: "idle" });
          }}
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!ready || send.kind === "sending"}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_var(--brand-glow)] transition hover:bg-brand-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {send.kind === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {selectedLine ? `Enviar avaliação da linha ${selectedLine.id}` : "Enviar avaliação"}
          </button>
          <p className="text-xs text-ink-2" role="status" aria-live="polite">
            {send.kind === "sent" && (
              <span className="inline-flex items-center gap-1 text-good">
                <Check className="size-3.5" aria-hidden="true" /> Obrigado! Nova avaliação desta linha em {RATING_COOLDOWN_MIN} min.
              </span>
            )}
            {send.kind === "error" && <span className="text-critical">{send.message}</span>}
            {send.kind === "idle" && !ready && (lineId === undefined ? "Escolha a linha e responda as duas perguntas." : "Responda as duas perguntas.")}
          </p>
        </div>
        <p className="text-xs text-ink-2">
          Anônimo: para evitar votos repetidos guardamos só códigos cifrados do aparelho e da conexão (nunca o IP em si), apagados em 1 dia.
        </p>
      </form>

      <section className="glass rounded-2xl p-5" aria-label={`Avaliações dos últimos ${RATING_WINDOW_MIN} minutos`}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <Users className="size-4 text-brand-2" aria-hidden="true" />
            Últimos {RATING_WINDOW_MIN} minutos
          </h3>
          <span className="text-[11px] uppercase tracking-wider text-ink-2">Passageiros · não oficial</span>
        </div>

        {summary === null && !loadError && (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-surface-2" />
            ))}
          </div>
        )}
        {loadError && summary === null && (
          <p className="text-sm text-ink-2">Não foi possível carregar as avaliações agora.</p>
        )}
        {summary !== null && shown.length === 0 && (
          <p className="rounded-lg border border-dashed border-rule p-4 text-sm text-ink-2">
            Nenhuma avaliação nos últimos {RATING_WINDOW_MIN} minutos. Está num trem? Conte como está.
          </p>
        )}
        {summary !== null && shown.length > 0 && (
          <ul className="space-y-3">
            {shown.map((l) => (
              <SummaryRow key={l.id} line={l} summary={byLine.get(l.id)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Question({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { value: number; label: string; tone: string }[];
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-flow-col sm:grid-cols-none">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={value === o.value}
            className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-3 text-sm transition ${
              value === o.value
                ? "border-brand-2 bg-brand/20 font-medium text-white"
                : "border-rule bg-surface-2/60 text-ink-2 hover:border-brand/50 hover:text-ink"
            }`}
          >
            <span className={`size-2 rounded-full ${o.tone}`} aria-hidden="true" />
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
