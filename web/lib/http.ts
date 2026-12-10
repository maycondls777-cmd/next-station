// Respostas padronizadas da API /api/v1.
//   sucesso: { data, meta? }
//   erro:    { error: { code, message, details? } }

export type ApiErrorCode =
  | "invalid_request"
  | "not_found"
  | "method_not_allowed"
  | "payload_too_large"
  | "upstream_unavailable";

/** Cache no CDN: `seconds` fresco, o dobro servindo velho enquanto revalida. */
function cacheHeader(seconds: number) {
  return seconds > 0 ? `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * 2}` : "no-store";
}

export function ok<T>(data: T, { meta, cache = 0, status = 200 }: { meta?: Record<string, unknown>; cache?: number; status?: number } = {}) {
  return Response.json(meta ? { data, meta } : { data }, {
    status,
    headers: { "cache-control": cacheHeader(cache), "access-control-allow-origin": "*" },
  });
}

export function fail(status: number, code: ApiErrorCode, message: string, details?: unknown) {
  return Response.json(
    { error: details === undefined ? { code, message } : { code, message, details } },
    { status, headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } },
  );
}

/** Erro ao ler o banco: não vaza detalhes internos para o cliente. */
export function upstreamFailure(error: unknown) {
  console.error("[api/v1]", error);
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
