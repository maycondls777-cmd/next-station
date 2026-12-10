"use client";

import { useSyncExternalStore } from "react";
import type { RoutePreference } from "@/lib/routing";

// Rotas salvas de quem não tem conta: ficam só neste aparelho (localStorage).
// Guardam apenas ids de estação e a preferência, nada de localização.

export interface SavedRoute {
  origin: string;
  destination: string;
  preference: RoutePreference;
  savedAt: string;
}

const KEY = "nextsampa:saved-routes:v1";
const MAX = 8;
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: SavedRoute[] } = { raw: null, value: [] };
const EMPTY: SavedRoute[] = [];

function read(): SavedRoute[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cache.raw) return cache.value;
  let value: SavedRoute[] = [];
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      value = parsed.filter(
        (r): r is SavedRoute => typeof r?.origin === "string" && typeof r?.destination === "string" && typeof r?.preference === "string",
      );
    }
  } catch {
    value = [];
  }
  cache = { raw, value };
  return value;
}

function write(list: SavedRoute[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    // modo privado / cota: segue sem salvar
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const same = (a: Pick<SavedRoute, "origin" | "destination">, b: Pick<SavedRoute, "origin" | "destination">) =>
  a.origin === b.origin && a.destination === b.destination;

export function useSavedRoutes() {
  const routes = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    routes,
    isSaved: (r: Pick<SavedRoute, "origin" | "destination">) => routes.some((x) => same(x, r)),
    save: (r: Omit<SavedRoute, "savedAt">) =>
      write([{ ...r, savedAt: new Date().toISOString() }, ...read().filter((x) => !same(x, r))]),
    remove: (r: Pick<SavedRoute, "origin" | "destination">) => write(read().filter((x) => !same(x, r))),
  };
}
