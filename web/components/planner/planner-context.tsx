"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { Network } from "@/lib/network";
import type { RouteSearchOption, RouteSearchResult } from "@/lib/route-search";
import type { RoutePreference } from "@/lib/routing";
import type { MapRoute } from "@/components/network/network-map";

type Status = "idle" | "loading" | "done" | "error";

interface PlannerState {
  origin: string | null;
  destination: string | null;
  preference: RoutePreference;
  status: Status;
  error: string | null;
  result: RouteSearchResult | null;
  selected: number;
  setOrigin: (id: string | null) => void;
  setDestination: (id: string | null) => void;
  setPreference: (p: RoutePreference) => void;
  swap: () => void;
  select: (i: number) => void;
  /** Busca com os valores atuais ou com os passados (rota salva). */
  search: (over?: { origin: string; destination: string; preference?: RoutePreference }) => Promise<void>;
  clear: () => void;
  /** Trajeto escolhido, no formato do mapa. */
  mapRoute: MapRoute | null;
}

const PlannerContext = createContext<PlannerState | null>(null);

/** null fora de um PlannerProvider (ex.: mapa sem planejador). */
export function usePlanner() {
  return useContext(PlannerContext);
}

/** Trechos do trajeto para desenhar no mapa (estações da linha entre embarque e desembarque). */
export function toMapRoute(option: RouteSearchOption | null, network: Network, origin: string | null, destination: string | null): MapRoute {
  const rides: MapRoute["rides"] = [];
  const walks: MapRoute["walks"] = [];
  for (const step of option?.steps ?? []) {
    if (step.kind === "walk") walks.push([step.from.id, step.to.id]);
    if (step.kind !== "ride" || step.line === null) continue;
    const line = network.lines.find((l) => l.id === step.line);
    if (!line) continue;
    const a = line.stations.indexOf(step.from.id);
    const b = line.stations.indexOf(step.to.id);
    if (a < 0 || b < 0) continue;
    const slice = line.stations.slice(Math.min(a, b), Math.max(a, b) + 1);
    rides.push({ lineId: line.id, stations: a <= b ? slice : slice.reverse() });
  }
  return { origin, destination, rides, walks };
}

export function PlannerProvider({
  network,
  initial,
  children,
}: {
  network: Network;
  initial?: { origin?: string | null; destination?: string | null };
  children: React.ReactNode;
}) {
  const valid = (id?: string | null) => (id && network.stations[id] ? id : null);
  const [origin, setOriginState] = useState<string | null>(valid(initial?.origin));
  const [destination, setDestinationState] = useState<string | null>(valid(initial?.destination));
  const [preference, setPreference] = useState<RoutePreference>("fastest");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RouteSearchResult | null>(null);
  const [selected, setSelected] = useState(0);
  const request = useRef(0);

  const reset = () => {
    setResult(null);
    setStatus("idle");
    setError(null);
  };
  const setOrigin = (id: string | null) => {
    setOriginState(id);
    reset();
  };
  const setDestination = (id: string | null) => {
    setDestinationState(id);
    reset();
  };

  const search = useCallback(
    async (over?: { origin: string; destination: string; preference?: RoutePreference }) => {
      const body = {
        origin: over?.origin ?? origin,
        destination: over?.destination ?? destination,
        preference: over?.preference ?? preference,
      };
      if (over) {
        setOriginState(over.origin);
        setDestinationState(over.destination);
        if (over.preference) setPreference(over.preference);
      }
      if (!body.origin || !body.destination) return;
      const id = ++request.current;
      setStatus("loading");
      setError(null);
      try {
        const res = await fetch("/api/v1/routes/search", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = await res.json();
        if (id !== request.current) return;
        if (!res.ok) {
          const detail = json?.error?.details?.[0]?.message;
          throw new Error(detail ?? json?.error?.message ?? "Não foi possível calcular a rota.");
        }
        setResult(json.data as RouteSearchResult);
        setSelected(0);
        setStatus("done");
      } catch (e) {
        if (id !== request.current) return;
        setError(e instanceof Error ? e.message : "Não foi possível calcular a rota.");
        setStatus("error");
      }
    },
    [origin, destination, preference],
  );

  const option = result?.options[selected] ?? null;
  const mapRoute = useMemo(
    () => (origin || destination ? toMapRoute(option, network, origin, destination) : null),
    [option, network, origin, destination],
  );

  const value: PlannerState = {
    origin,
    destination,
    preference,
    status,
    error,
    result,
    selected,
    setOrigin,
    setDestination,
    setPreference: (p) => {
      setPreference(p);
      reset();
    },
    swap: () => {
      setOriginState(destination);
      setDestinationState(origin);
      reset();
    },
    select: setSelected,
    search,
    clear: () => {
      setOriginState(null);
      setDestinationState(null);
      reset();
    },
    mapRoute,
  };

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}
