// Grava uma rodada no Supabase chamando a função `ingest_snapshot` pela API
// REST (PostgREST). Usa só `fetch`, para funcionar igual na Edge Function e
// no script local, sem depender do supabase-js.

import type { IngestPayload, IngestResult } from "./collect.ts";

export interface SupabaseTarget {
  /** https://<ref>.supabase.co ou http://127.0.0.1:54321 */
  url: string;
  /** Chave secreta (sb_secret_...) ou a service_role JWT antiga. Nunca a anon. */
  serviceKey: string;
}

export function supabaseStore(target: SupabaseTarget, fetchImpl: typeof fetch = fetch) {
  const endpoint = `${target.url.replace(/\/+$/, "")}/rest/v1/rpc/ingest_snapshot`;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    apikey: target.serviceKey,
  };
  // As chaves antigas são JWTs e também vão no Authorization; as novas
  // (sb_secret_...) vão só no apikey.
  if (target.serviceKey.startsWith("eyJ")) {
    headers.authorization = `Bearer ${target.serviceKey}`;
  }

  return async (payload: IngestPayload): Promise<IngestResult> => {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ p_snapshot: payload }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = await response.text();
    if (!response.ok) {
      throw new Error(`ingest_snapshot respondeu HTTP ${response.status}: ${body.slice(0, 500)}`);
    }
    return JSON.parse(body) as IngestResult;
  };
}
