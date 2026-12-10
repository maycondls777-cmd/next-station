import { anonymize, checkLimit, clientIp, type Limit } from "./rate-limit.ts";

// Respostas padronizadas da API /api/v1.
//   sucesso: { data, meta? }
//   erro:    { error: { code, message, details? } }

export type ApiErrorCode =
  | "invalid_request"
  | "not_found"
  | "method_not_allowed"
  | "payload_too_large"
  | "unsupported_media_type"
  | "rate_limited"
  | "upstream_unavailable";

/** Cache no CDN: `seconds` fresco, o dobro servindo velho enquanto revalida. */
function cacheHeader(seconds: number) {
  return seconds > 0 ? `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * 2}` : "no-store";
}

/**
 * `cors: false` para endpoints que só o próprio site usa (ex.: busca de
 * rota): navegadores em outros sites não leem a resposta. CORS não é
 * autenticação; o limite por IP vale para qualquer cliente.
 */
export function ok<T>(
  data: T,
  { meta, cache = 0, status = 200, cors = true }: { meta?: Record<string, unknown>; cache?: number; status?: number; cors?: boolean } = {},
) {
  const headers: Record<string, string> = { "cache-control": cacheHeader(cache) };
  if (cors) headers["access-control-allow-origin"] = "*";
  return Response.json(meta ? { data, meta } : { data }, { status, headers });
}

export function fail(status: number, code: ApiErrorCode, message: string, details?: unknown) {
  return Response.json(
    { error: details === undefined ? { code, message } : { code, message, details } },
    { status, headers: { "cache-control": "no-store" } },
  );
}

/** Log estruturado de segurança (sem IP em texto, sem corpo de requisição). */
export function securityLog(event: string, fields: Record<string, string | number>) {
  console.warn(JSON.stringify({ level: "warn", source: "api/v1", event, ...fields, at: new Date().toISOString() }));
}

/** Aplica o limite; devolve a resposta 429 ou null para seguir. */
export function rateLimited(req: Request, scope: string, limit: Limit) {
  const ip = clientIp(req.headers);
  const r = checkLimit(scope, ip, limit);
  if (r.ok) return null;
  securityLog("rate_limited", { scope, client: anonymize(ip), retryAfter: r.retryAfter });
  const res = fail(429, "rate_limited", "Muitas requisições. Tente de novo em instantes.");
  res.headers.set("retry-after", String(r.retryAfter));
  return res;
}

/** Erro ao ler o banco: não vaza detalhes internos para o cliente. */
export function upstreamFailure(error: unknown) {
  const message = error instanceof Error ? error.message.slice(0, 300) : "erro desconhecido";
  console.error(JSON.stringify({ level: "error", source: "api/v1", event: "upstream_failure", message, at: new Date().toISOString() }));
  return fail(503, "upstream_unavailable", "Fonte de dados indisponível no momento. Tente de novo em instantes.");
}

/** Id numérico de linha vindo da URL. */
export function parseLineId(raw: string): number | null {
  return /^\d{1,3}$/.test(raw) ? Number(raw) : null;
}

/** Id de estação: o slug do cadastro (letras minúsculas, dígitos e hífen). */
export function parseStationId(raw: string): string | null {
  return /^[a-z0-9-]{1,80}$/.test(raw) ? raw : null;
}
