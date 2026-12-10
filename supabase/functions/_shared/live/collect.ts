// Uma rodada do coletor: baixa a fonte, interpreta e entrega ao banco.
//
// Toda rodada vira uma linha em `collector_runs`, com sucesso ou com falha.
// É isso que permite separar, no histórico, "a linha estava normal" de
// "o coletor não estava olhando".

import {
  fetchMetroSp,
  METRO_SP_SOURCE,
  parseMetroSp,
  type FetchResult,
} from "./sources/metro-sp.ts";
import type { LineReport } from "./types.ts";

/** O que vai para a função `ingest_snapshot` do banco (JSON em snake_case). */
export interface IngestPayload {
  source: string;
  observed_at: string;
  ok: boolean;
  http_status: number | null;
  duration_ms: number;
  source_updated_at: string | null;
  error: string | null;
  lines: Array<{
    line_id: number;
    name: string;
    color_hex: string | null;
    status: LineReport["status"];
    status_text: string;
    detail_title: string | null;
    detail_text: string | null;
    indicator_hex: string | null;
    source_updated_at: string | null;
  }>;
}

export interface IngestResult {
  run_id: number;
  ok: boolean;
  lines_seen: number;
  changes: number;
  error?: string | null;
}

export interface CollectDeps {
  fetchSource?: () => Promise<FetchResult>;
  store: (payload: IngestPayload) => Promise<IngestResult>;
  now?: () => Date;
}

export interface CollectOutcome {
  payload: IngestPayload;
  result: IngestResult;
}

function describe(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}

/** Monta o payload de uma rodada. Nunca lança: falhas viram `ok: false`. */
export async function buildPayload(
  fetchSource: () => Promise<FetchResult> = () => fetchMetroSp(),
  now: () => Date = () => new Date(),
): Promise<IngestPayload> {
  const observedAt = now();
  const startedMs = Date.now();
  const base = {
    source: METRO_SP_SOURCE,
    observed_at: observedAt.toISOString(),
    source_updated_at: null,
    lines: [],
  };

  let fetched: FetchResult;
  try {
    fetched = await fetchSource();
  } catch (error) {
    return { ...base, ok: false, http_status: null, duration_ms: Date.now() - startedMs, error: describe(error) };
  }

  if (fetched.httpStatus !== 200) {
    return {
      ...base,
      ok: false,
      http_status: fetched.httpStatus,
      duration_ms: Date.now() - startedMs,
      error: `HTTP ${fetched.httpStatus}`,
    };
  }

  try {
    const snapshot = parseMetroSp(fetched.body, observedAt);
    return {
      source: snapshot.source,
      observed_at: snapshot.observedAt,
      ok: true,
      http_status: fetched.httpStatus,
      duration_ms: Date.now() - startedMs,
      source_updated_at: snapshot.sourceUpdatedAt,
      error: null,
      lines: snapshot.lines.map((line) => ({
        line_id: line.lineId,
        name: line.name,
        color_hex: line.colorHex,
        status: line.status,
        status_text: line.statusText,
        detail_title: line.detailTitle,
        detail_text: line.detailText,
        indicator_hex: line.indicatorHex,
        source_updated_at: line.sourceUpdatedAt,
      })),
    };
  } catch (error) {
    return {
      ...base,
      ok: false,
      http_status: fetched.httpStatus,
      duration_ms: Date.now() - startedMs,
      error: describe(error),
    };
  }
}

/** Uma rodada completa: monta o payload e grava. */
export async function collectOnce(deps: CollectDeps): Promise<CollectOutcome> {
  const payload = await buildPayload(deps.fetchSource, deps.now);
  const result = await deps.store(payload);
  return { payload, result };
}
