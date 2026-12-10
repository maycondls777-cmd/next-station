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
