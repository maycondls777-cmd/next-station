import "server-only";
import { cacheLife } from "next/cache";
import { rpc, select } from "./supabase";
import type { Availability, CollectorHealth, CurrentLine, HeatmapCell, Incident, Period } from "./types";

// O coletor grava a cada 2 minutos. Um minuto de cache no servidor é fresco
// o bastante e poupa o banco; o navegador revalida em 30 s.

const HOUR = 3_600_000;

export async function getCurrentLines(): Promise<CurrentLine[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  // Só linhas que alguma fonte já leu. O cadastro da rede (stations) traz
  // linhas sem fonte de status ainda (CPTM); elas existem para o Route, mas
  // no quadro seriam um "Sem leitura" permanente.
  const [lines, observed] = await Promise.all([
    select<CurrentLine[]>("line_status_current?select=*&order=line_id"),
    select<{ id: number; line_status_periods: unknown[] }[]>(
      "lines?select=id,line_status_periods(line_id)&line_status_periods.limit=1",
    ),
  ]);
  const seen = new Set(observed.filter((l) => l.line_status_periods.length > 0).map((l) => l.id));
  return lines.filter((l) => seen.has(l.line_id));
}

export async function getCollectorHealth(): Promise<CollectorHealth> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const [last, lastOk, first] = await Promise.all([
    select<{ observed_at: string; ok: boolean; error: string | null }[]>(
      "collector_runs?select=observed_at,ok,error&order=observed_at.desc&limit=1",
    ),
    select<{ observed_at: string }[]>("collector_runs?select=observed_at&ok=is.true&order=observed_at.desc&limit=1"),
    select<{ observed_at: string }[]>("collector_runs?select=observed_at&order=observed_at.asc&limit=1"),
  ]);
  return {
    lastRunAt: last[0]?.observed_at ?? null,
    lastRunOk: last[0]?.ok ?? null,
    lastError: last[0]?.error ?? null,
    lastOkAt: lastOk[0]?.observed_at ?? null,
    firstRunAt: first[0]?.observed_at ?? null,
    checkedAt: new Date().toISOString(),
  };
}

/** Períodos que tocam as últimas `hours` horas (de uma linha ou de todas). */
export async function getRecentPeriods(hours: number, lineId?: number) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const to = new Date();
  const from = new Date(to.getTime() - hours * HOUR);
  const filters = [
    "select=line_id,status,status_text,detail_text,started_at,ended_at,last_seen_at",
    `or=(ended_at.is.null,ended_at.gt.${from.toISOString()})`,
    lineId ? `line_id=eq.${lineId}` : null,
    "order=started_at",
  ].filter(Boolean);
  const periods = await select<Period[]>(`line_status_periods?${filters.join("&")}`);
  return { from: from.toISOString(), to: to.toISOString(), periods };
}

export async function getAvailability(hours: number): Promise<Availability[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 120, expire: 600 });
  const to = new Date();
  const from = new Date(to.getTime() - hours * HOUR);
  return rpc<Availability[]>("line_availability", { p_from: from.toISOString(), p_to: to.toISOString() });
}

export async function getIncidents(lineId: number, limit = 30): Promise<Incident[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  return select<Incident[]>(`line_incident_timeline?select=*&line_id=eq.${lineId}&order=started_at.desc&limit=${limit}`);
}

export async function getHeatmap(lineId: number, days: number): Promise<HeatmapCell[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * HOUR);
  return rpc<HeatmapCell[]>("line_status_heatmap", {
    p_from: from.toISOString(),
    p_to: to.toISOString(),
    p_line_id: lineId,
  });
}
