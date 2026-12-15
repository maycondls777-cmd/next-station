import "server-only";
import { cacheLife } from "next/cache";
import { rpc, select } from "./supabase";
import type { Network, NetworkLine, NetworkStation } from "./network";
import type { FeedPeriod } from "./incident-feed";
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

/** Ocorrências recentes de todas as linhas. */
export async function getRecentIncidents(limit = 50): Promise<Incident[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  return select<Incident[]>(`line_incident_timeline?select=*&order=started_at.desc&limit=${limit}`);
}

/** Ocorrências iniciadas nos últimos `days` dias, mais recentes primeiro. */
export async function getIncidentsSince(days: number): Promise<Incident[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const from = new Date(Date.now() - days * 24 * HOUR).toISOString();
  return select<Incident[]>(`line_incident_timeline?select=*&started_at=gte.${from}&order=started_at.desc&limit=500`);
}

/**
 * Períodos de estado das linhas dadas a partir de `fromIso`: as atualizações
 * da operadora durante cada ocorrência e o estado que a encerrou.
 */
export async function getPeriodsForFeed(lineIds: number[], fromIso: string): Promise<FeedPeriod[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const ids = [...new Set(lineIds)].filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length === 0 || !Number.isFinite(Date.parse(fromIso))) return [];
  return select<FeedPeriod[]>(
    `line_status_periods?select=line_id,status,status_text,detail_text,started_at&line_id=in.(${ids.join(",")})` +
      `&started_at=gte.${new Date(fromIso).toISOString()}&order=started_at&limit=1000`,
  );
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

/**
 * Cadastro da rede: linhas com estações, em ordem. Muda só com migration,
 * então o cache é longo.
 */
export async function getNetwork(): Promise<Network> {
  "use cache";
  cacheLife("hours");
  const [lines, operators, stations, positions] = await Promise.all([
    select<{ id: number; name: string; color_hex: string; operator_id: string | null; mode: string | null }[]>(
      "lines?select=id,name,color_hex,operator_id,mode&is_active=is.true&order=id",
    ),
    select<{ id: string; name: string }[]>("operators?select=id,name"),
    select<{ id: string; name: string; lat: number; lon: number; wikidata_id: string | null }[]>(
      "stations?select=id,name,lat,lon,wikidata_id",
    ),
    select<{ line_id: number; station_id: string; seq: number }[]>(
      "line_stations?select=line_id,station_id,seq&order=line_id,seq",
    ),
  ]);

  const operatorName = new Map(operators.map((o) => [o.id, o.name]));
  const byLine = new Map<number, string[]>();
  for (const p of positions) byLine.set(p.line_id, [...(byLine.get(p.line_id) ?? []), p.station_id]);

  const networkLines: NetworkLine[] = lines
    .filter((l) => (byLine.get(l.id)?.length ?? 0) > 1)
    .map((l) => ({
      id: l.id,
      name: l.name,
      color: l.color_hex,
      operator: l.operator_id ? (operatorName.get(l.operator_id) ?? null) : null,
      mode: l.mode,
      stations: byLine.get(l.id)!,
    }));

  const servedBy = new Map<string, number[]>();
  for (const l of networkLines) for (const s of l.stations) servedBy.set(s, [...(servedBy.get(s) ?? []), l.id]);

  const networkStations: Record<string, NetworkStation> = {};
  for (const s of stations) {
    const served = servedBy.get(s.id);
    if (!served) continue;
    networkStations[s.id] = { id: s.id, name: s.name, lat: s.lat, lon: s.lon, wikidataId: s.wikidata_id, lines: served };
  }
  return { lines: networkLines, stations: networkStations };
}
