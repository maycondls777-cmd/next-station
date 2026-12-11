// Avaliações dos passageiros: escalas, rótulos e resumo. Compartilhado entre
// servidor e navegador (sem segredo: a chave é a publicável).

export const RATING_WINDOW_MIN = 30;
export const RATING_COOLDOWN_MIN = 10;
/** Abaixo disso o resumo aparece como "poucas avaliações". */
export const RATING_MIN_SAMPLE = 3;

export const CROWDING = [
  { value: 1, key: "tranquila", label: "Tranquila", tone: "bg-good" },
  { value: 2, key: "normal", label: "Normal", tone: "bg-brand-2" },
  { value: 3, key: "cheia", label: "Cheia", tone: "bg-warning" },
  { value: 4, key: "lotada", label: "Lotada", tone: "bg-critical" },
] as const;

export const FLOW = [
  { value: 1, key: "fluindo", label: "Fluindo", tone: "bg-good" },
  { value: 2, key: "lento", label: "Lento", tone: "bg-warning" },
  { value: 3, key: "parado", label: "Parado", tone: "bg-critical" },
] as const;

export interface RatingSummary {
  line_id: number;
  total: number;
  tranquila: number;
  normal: number;
  cheia: number;
  lotada: number;
  fluindo: number;
  lento: number;
  parado: number;
  last_at: string;
}

export type RateResult =
  | { ok: true }
  | { ok: false; reason: "too_soon"; retry_after_s: number }
  | { ok: false; reason: "too_many_from_network" | "invalid_client" | "invalid_answer" | "unknown_line" };

export interface PublicSupabase {
  url: string;
  key: string;
}

async function rpc<T>(sb: PublicSupabase, fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${sb.url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: sb.key, "content-type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export function fetchRatingSummary(sb: PublicSupabase): Promise<RatingSummary[]> {
  return rpc<RatingSummary[]>(sb, "line_ratings_summary", { p_minutes: RATING_WINDOW_MIN });
}

export function submitRating(sb: PublicSupabase, lineId: number, crowding: number, flow: number, client: string) {
  return rpc<RateResult>(sb, "rate_line", { p_line_id: lineId, p_crowding: crowding, p_flow: flow, p_client: client });
}

/** Opção mais votada e a fatia dela (empate: a pior, por prudência). */
export function dominant<T extends { key: string; value: number }>(
  options: readonly T[],
  summary: RatingSummary,
): { option: T; share: number } | null {
  if (summary.total === 0) return null;
  let best: T | null = null;
  let bestCount = -1;
  for (const o of options) {
    const c = Number(summary[o.key as keyof RatingSummary]);
    if (c >= bestCount) {
      best = o;
      bestCount = c;
    }
  }
  return best ? { option: best, share: bestCount / summary.total } : null;
}

// ---------------------------------------------------------------------------
// Relatos por estação (report_station / station_reports_summary).
// ---------------------------------------------------------------------------

export const STATION_WINDOW_MIN = 60;

/** Itens do relato. "Tudo normal" (0) não se combina com os outros. */
export const STATION_ISSUES = [
  { value: 1, key: "lotada", label: "Estação lotada" },
  { value: 2, key: "escada", label: "Escada rolante parada" },
  { value: 3, key: "elevador", label: "Elevador parado" },
  { value: 4, key: "acesso", label: "Acesso ou entrada fechada" },
  { value: 5, key: "bilheteria", label: "Bilheteria ou recarga com problema" },
] as const;
export const STATION_OK = { value: 0, key: "normal", label: "Tudo normal" } as const;

export interface StationSummary {
  station_id: string;
  total: number;
  normal: number;
  lotada: number;
  escada: number;
  elevador: number;
  acesso: number;
  bilheteria: number;
  last_at: string;
}

export type StationReportResult =
  | { ok: true }
  | { ok: false; reason: "too_soon"; retry_after_s: number }
  | { ok: false; reason: "too_many_from_network" | "invalid_client" | "invalid_answer" | "unknown_station" };

export async function fetchStationSummary(sb: PublicSupabase, stationId: string): Promise<StationSummary | null> {
  const rows = await rpc<StationSummary[]>(sb, "station_reports_summary", {
    p_station_id: stationId,
    p_minutes: STATION_WINDOW_MIN,
  });
  return rows[0] ? { ...rows[0], ...numeric(rows[0]) } : null;
}

function numeric(r: StationSummary) {
  const n = (v: unknown) => Number(v ?? 0);
  return {
    total: n(r.total),
    normal: n(r.normal),
    lotada: n(r.lotada),
    escada: n(r.escada),
    elevador: n(r.elevador),
    acesso: n(r.acesso),
    bilheteria: n(r.bilheteria),
  };
}

export function submitStationReport(sb: PublicSupabase, stationId: string, issues: number[], client: string) {
  return rpc<StationReportResult>(sb, "report_station", { p_station_id: stationId, p_issues: issues, p_client: client });
}

/** Itens com relato, do mais citado ao menos citado. */
export function stationHighlights(s: StationSummary) {
  return STATION_ISSUES.map((i) => ({ ...i, count: s[i.key] }))
    .filter((i) => i.count > 0)
    .sort((a, b) => b.count - a.count);
}

const CLIENT_KEY = "nextsampa-client";

/** Identificador aleatório do aparelho, só para limitar envios repetidos (navegador). */
export function clientId(): string {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}
