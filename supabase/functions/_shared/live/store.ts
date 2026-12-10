// Fala com o Supabase pela API REST (PostgREST), chamando funções do banco.
// Usa só `fetch`, para funcionar igual na Edge Function e no script local,
// sem depender do supabase-js.

import type { IngestPayload, IngestResult } from "./collect.ts";

export interface SupabaseTarget {
  /** https://<ref>.supabase.co ou http://127.0.0.1:54321 */
  url: string;
  /** Chave secreta (sb_secret_...) ou a service_role JWT antiga. Nunca a anon. */
  serviceKey: string;
}

/** Chama `public.<fn>(args)` e devolve o JSON da resposta. */
export function supabaseRpc(target: SupabaseTarget, fetchImpl: typeof fetch = fetch) {
  const base = `${target.url.replace(/\/+$/, "")}/rest/v1/rpc`;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    apikey: target.serviceKey,
  };
  // As chaves antigas são JWTs e também vão no Authorization; as novas
  // (sb_secret_...) vão só no apikey.
  if (target.serviceKey.startsWith("eyJ")) {
    headers.authorization = `Bearer ${target.serviceKey}`;
  }

  return async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
    const response = await fetchImpl(`${base}/${fn}`, {
      method: "POST",
      headers,
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(20_000),
    });
    const body = await response.text();
    if (!response.ok) {
      throw new Error(`${fn} respondeu HTTP ${response.status}: ${body.slice(0, 500)}`);
    }
    return JSON.parse(body) as T;
  };
}

/** Grava uma rodada via `ingest_snapshot`. */
export function supabaseStore(target: SupabaseTarget, fetchImpl: typeof fetch = fetch) {
  const rpc = supabaseRpc(target, fetchImpl);
  return (payload: IngestPayload) => rpc<IngestResult>("ingest_snapshot", { p_snapshot: payload });
}
