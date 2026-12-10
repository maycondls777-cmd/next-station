"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { fetchRatingSummary, type PublicSupabase, type RatingSummary } from "@/lib/ratings";

const REFRESH_MS = 30_000;

interface RatingsState {
  supabase: PublicSupabase;
  /** null enquanto carrega pela primeira vez. */
  summary: Map<number, RatingSummary> | null;
  failed: boolean;
  reload: () => Promise<void>;
}

const RatingsContext = createContext<RatingsState | null>(null);

/**
 * Busca o resumo das avaliações uma vez para a página inteira (cartões das
 * linhas e formulário) e atualiza a cada 30 s enquanto a aba está visível.
 */
export function RatingsProvider({ supabase, children }: { supabase: PublicSupabase; children: React.ReactNode }) {
  const [summary, setSummary] = useState<Map<number, RatingSummary> | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const rows = await fetchRatingSummary(supabase);
      setSummary(new Map(rows.map((r) => [r.line_id, r])));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [supabase]);

  useEffect(() => {
    let alive = true;
    const run = () => {
      if (alive && document.visibilityState === "visible") void reload();
    };
    const first = setTimeout(run, 0);
    const timer = setInterval(run, REFRESH_MS);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [reload]);

  return <RatingsContext value={{ supabase, summary, failed, reload }}>{children}</RatingsContext>;
}

export function useRatings(): RatingsState {
  const ctx = useContext(RatingsContext);
  if (!ctx) throw new Error("useRatings precisa de <RatingsProvider>");
  return ctx;
}
