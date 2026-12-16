// Limite de requisições por IP, em memória (janela deslizante simples).
//
// Vale por instância da função: na Vercel as instâncias são reaproveitadas
// (Fluid compute), então segura rajadas de um mesmo cliente, mas não é um
// limite global. O limite global fica no firewall da Vercel (ver
// docs/SEGURANCA.md). O IP nunca é guardado em texto: só um hash curto.

export interface Limit {
  /** Pedidos permitidos por janela. */
  max: number;
  /** Tamanho da janela, em ms. */
  windowMs: number;
}

export const LIMITS = {
  routeSearch: { max: 60, windowMs: 60_000 },
  stationSearch: { max: 120, windowMs: 60_000 },
  pageView: { max: 30, windowMs: 60_000 },
} satisfies Record<string, Limit>;

const MAX_KEYS = 10_000;
const buckets = new Map<string, number[]>();

/** Hash FNV-1a curto: separa clientes sem guardar o IP. */
export function anonymize(value: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** IP do cliente. Na Vercel, x-forwarded-for é reescrito pela borda. */
export function clientIp(headers: Headers): string {
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

export function checkLimit(
  scope: string,
  client: string,
  limit: Limit,
  now = Date.now(),
): { ok: true; remaining: number } | { ok: false; retryAfter: number } {
  const key = `${scope}:${anonymize(client)}`;
  const from = now - limit.windowMs;
  const hits = (buckets.get(key) ?? []).filter((t) => t > from);
  if (hits.length >= limit.max) {
    buckets.set(key, hits);
    return { ok: false, retryAfter: Math.max(1, Math.ceil((hits[0] + limit.windowMs - now) / 1000)) };
  }
  hits.push(now);
  buckets.delete(key); // reinsere no fim: o Map fica em ordem de uso
  buckets.set(key, hits);
  if (buckets.size > MAX_KEYS) buckets.delete(buckets.keys().next().value!);
  return { ok: true, remaining: limit.max - hits.length };
}

/** Só para testes. */
export function resetLimits() {
  buckets.clear();
}
