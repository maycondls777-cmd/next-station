"use client";

import { Check, Loader2, Megaphone, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  RATING_COOLDOWN_MIN,
  STATION_ISSUES,
  STATION_OK,
  STATION_WINDOW_MIN,
  clientId,
  fetchStationSummary,
  stationHighlights,
  submitStationReport,
  type PublicSupabase,
  type StationSummary,
} from "@/lib/ratings";

const REFRESH_MS = 60_000;

type Send = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

function errorMessage(reason: string, retryAfter?: number) {
  switch (reason) {
    case "too_soon":
      return `Você já relatou esta estação agora há pouco. Tente de novo em ${Math.max(1, Math.ceil((retryAfter ?? 60) / 60))} min.`;
    case "too_many_from_network":
      return "Muitos relatos desta rede para esta estação nos últimos minutos. Tente mais tarde.";
    case "unknown_station":
      return "Essa estação não está disponível para relatos.";
    default:
      return "Não foi possível enviar o relato.";
  }
}

const ago = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return min < 1 ? "agora" : `há ${min} min`;
};

/**
 * Relatos de passageiros de uma estação: o resumo da última hora e o
 * formulário (marcar um ou mais problemas, ou "tudo normal"). Percepção de
 * passageiros, não informação oficial. Anônimo; limites no banco.
 */
export function StationReports({ supabase, stationId }: { supabase: PublicSupabase; stationId: string }) {
  const [summary, setSummary] = useState<StationSummary | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [send, setSend] = useState<Send>({ kind: "idle" });

  const load = useCallback(async () => {
    try {
      setSummary(await fetchStationSummary(supabase, stationId));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [supabase, stationId]);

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

  const toggle = (v: number) => {
    setSend({ kind: "idle" });
    setPicked((cur) => {
      if (v === STATION_OK.value) return cur.includes(v) ? [] : [v];
      const rest = cur.filter((x) => x !== STATION_OK.value);
      return rest.includes(v) ? rest.filter((x) => x !== v) : [...rest, v];
    });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (picked.length === 0) return;
    setSend({ kind: "sending" });
    try {
      const r = await submitStationReport(supabase, stationId, picked, clientId());
      if (r.ok) {
        setSend({ kind: "sent" });
        setPicked([]);
        setOpen(false);
        void load();
      } else {
        setSend({ kind: "error", message: errorMessage(r.reason, "retry_after_s" in r ? r.retry_after_s : undefined) });
      }
    } catch {
      setSend({ kind: "error", message: "Sem conexão com o servidor. Tente de novo." });
    }
  }

  const highlights = summary ? stationHighlights(summary) : [];
  const options = [STATION_OK, ...STATION_ISSUES];

  return (
    <section className="space-y-3" aria-labelledby={`relatos-${stationId}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={`relatos-${stationId}`} className="flex items-center gap-2 text-sm font-semibold text-strong">
          <Users className="size-4 text-brand-2" aria-hidden="true" />
          Relatos de passageiros
        </h3>
        <span className="rounded-full border border-rule px-2 py-0.5 text-[11px] text-ink-2">Não oficial</span>
      </div>

      <div aria-live="polite">
        {summary === undefined && !failed && <div className="h-5 w-48 animate-pulse rounded bg-surface-2" aria-busy="true" />}
        {failed && summary === undefined && <p className="text-sm text-ink-2">Não foi possível carregar os relatos agora.</p>}
        {summary === null && <p className="text-sm text-ink-2">Nenhum relato na última hora.</p>}
        {summary && (
          <div className="space-y-1.5">
            <p className="text-xs text-ink-2">
              {summary.total} {summary.total === 1 ? "relato" : "relatos"} na última hora · último {ago(summary.last_at)}
            </p>
            {highlights.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {highlights.map((h) => (
                  <li key={h.key} className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_oklab,var(--warning)_14%,transparent)] px-2.5 py-1 text-xs font-medium text-ink">
                    <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
                    {h.label}
                    <span className="tabular-nums text-ink-2">· {h.count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-sm text-ink">
                <span className="size-1.5 rounded-full bg-good" aria-hidden="true" />
                Passageiros relatam tudo normal
              </p>
            )}
          </div>
        )}
      </div>

      {send.kind === "sent" && !open && (
        <p className="inline-flex items-center gap-1.5 text-sm text-good" role="status">
          <Check className="size-4" aria-hidden="true" /> Obrigado! Seu relato já conta para quem passar por aqui.
        </p>
      )}

      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setSend({ kind: "idle" });
          }}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-rule px-3.5 text-sm font-medium text-ink hover:bg-surface-2"
        >
          <Megaphone className="size-4 text-brand-2" aria-hidden="true" />
          Relatar como está a estação
        </button>
      ) : (
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-rule bg-surface/60 p-3">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-strong">O que está acontecendo? Marque o que vale agora.</legend>
            <div className="flex flex-wrap gap-1.5">
              {options.map((o) => {
                const on = picked.includes(o.value);
                return (
                  <label
                    key={o.value}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition has-focus-visible:ring-2 has-focus-visible:ring-focus ${
                      on ? "border-brand bg-brand text-white" : "border-rule text-ink hover:bg-surface-2"
                    }`}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggle(o.value)} className="sr-only" />
                    {o.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={picked.length === 0 || send.kind === "sending"}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {send.kind === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Enviar relato
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-full px-3 text-sm text-ink-2 hover:text-ink">
              Cancelar
            </button>
          </div>
          {send.kind === "error" && (
            <p className="text-sm text-warning" role="alert">
              {send.message}
            </p>
          )}
          <p className="text-[11px] leading-snug text-ink-2">
            Anônimo, sem cadastro. Vale por {STATION_WINDOW_MIN} minutos; dá para relatar de novo depois de {RATING_COOLDOWN_MIN} min.
          </p>
        </form>
      )}
    </section>
  );
}
