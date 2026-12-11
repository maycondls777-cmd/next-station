"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ALERTS_KEY,
  AlertsError,
  EMPTY_PREFS,
  parsePrefs,
  pushSupport,
  syncSubscription,
  wantedLines,
  type AlertPrefs,
  type PushSupport,
} from "@/lib/alerts";
import type { PublicSupabase } from "@/lib/ratings";

const DAY = 24 * 3_600_000;
const listeners = new Set<() => void>();
let cache: { raw: string | null; prefs: AlertPrefs } | null = null;

function read(): AlertPrefs {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(ALERTS_KEY);
  } catch {
    // sem storage
  }
  if (!cache || cache.raw !== raw) cache = { raw, prefs: parsePrefs(raw) };
  return cache.prefs;
}

function write(prefs: AlertPrefs) {
  try {
    localStorage.setItem(ALERTS_KEY, JSON.stringify(prefs));
  } catch {
    // sem storage: vale só nesta visita
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === ALERTS_KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

interface AlertsState {
  prefs: AlertPrefs;
  /** null no servidor (sem navegador para perguntar). */
  support: PushSupport | null;
  busy: boolean;
  error: string | null;
  followsLine: (id: number) => boolean;
  followsRoute: (key: string) => boolean;
  toggleLine: (id: number) => Promise<void>;
  toggleRoute: (key: string, lines: number[]) => Promise<void>;
  /** Rota apagada: tira o alerta dela sem pedir permissão. */
  dropRoute: (key: string) => Promise<void>;
}

const AlertsContext = createContext<AlertsState | null>(null);

export function AlertsProvider({ supabase, children }: { supabase: PublicSupabase; children: React.ReactNode }) {
  const prefs = useSyncExternalStore(subscribe, read, () => EMPTY_PREFS);
  const support = useSyncExternalStore(
    subscribe,
    () => pushSupport(),
    () => null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback(
    async (next: AlertPrefs) => {
      setBusy(true);
      setError(null);
      try {
        await syncSubscription(supabase, wantedLines(next));
        write({ ...next, syncedAt: Date.now() });
      } catch (e) {
        setError(e instanceof AlertsError ? e.message : "Não foi possível atualizar os alertas. Tente de novo.");
        listeners.forEach((l) => l()); // a permissão pode ter mudado
      } finally {
        setBusy(false);
      }
    },
    [supabase],
  );

  // Uma vez por dia confirma a inscrição no servidor (sem pedir nada ao
  // usuário): cobre o navegador ter renovado o endpoint ou a chave ter mudado.
  useEffect(() => {
    const lines = wantedLines(prefs);
    if (!lines.length || (prefs.syncedAt && Date.now() - prefs.syncedAt < DAY)) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const t = setTimeout(() => {
      syncSubscription(supabase, lines)
        .then(() => write({ ...read(), syncedAt: Date.now() }))
        .catch(() => {});
    }, 3000);
    return () => clearTimeout(t);
  }, [prefs, supabase]);

  const value = useMemo<AlertsState>(
    () => ({
      prefs,
      support,
      busy,
      error,
      followsLine: (id) => prefs.lines.includes(id),
      followsRoute: (key) => prefs.routes.some((r) => r.key === key),
      toggleLine: (id) =>
        apply({ ...prefs, lines: prefs.lines.includes(id) ? prefs.lines.filter((l) => l !== id) : [...prefs.lines, id] }),
      toggleRoute: (key, lines) =>
        apply({
          ...prefs,
          routes: prefs.routes.some((r) => r.key === key)
            ? prefs.routes.filter((r) => r.key !== key)
            : [...prefs.routes, { key, lines }],
        }),
      dropRoute: async (key) => {
        if (!prefs.routes.some((r) => r.key === key)) return;
        await apply({ ...prefs, routes: prefs.routes.filter((r) => r.key !== key) });
      },
    }),
    [prefs, support, busy, error, apply],
  );

  return <AlertsContext value={value}>{children}</AlertsContext>;
}

export function useAlerts(): AlertsState {
  const ctx = useContext(AlertsContext);
  if (!ctx) throw new Error("useAlerts precisa de <AlertsProvider>");
  return ctx;
}
