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
import { fetchMotiva, MOTIVA_8E9, motivaSourceId, parseMotiva } from "./sources/motiva.ts";
import {
  fetchTicLine7,
  fetchTicLines,
  parseTicLine7,
  parseTicLines,
  TIC_LINE7_SOURCE,
  TIC_LINES_SOURCE,
} from "./sources/tic-trens.ts";
import type { LineReport, Snapshot } from "./types.ts";

/** Uma fonte de situação: como baixar e como interpretar. */
export interface LiveSource {
  id: string;
  fetch: () => Promise<FetchResult>;
  parse: (body: string, observedAt: Date) => Snapshot;
}

/**
 * Fontes lidas a cada rodada, em ordem de prioridade: se duas trazem a mesma
 * linha, vale a primeira. O "Direto do Metrô" vem antes e continua dono das
 * linhas 4 e 5, que a Motiva também publica. A TIC Trens vem por último e
 * só traz as linhas sem outra fonte (6, 7, 10, 11, 12 e 13).
 */
export const DEFAULT_SOURCES: LiveSource[] = [
  { id: METRO_SP_SOURCE, fetch: () => fetchMetroSp(), parse: parseMetroSp },
  {
    id: motivaSourceId(MOTIVA_8E9),
    fetch: () => fetchMotiva(MOTIVA_8E9),
    parse: (body, at) => parseMotiva(body, MOTIVA_8E9, at),
  },
  { id: TIC_LINES_SOURCE, fetch: () => fetchTicLines(), parse: parseTicLines },
  { id: TIC_LINE7_SOURCE, fetch: () => fetchTicLine7(), parse: parseTicLine7 },
];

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
  sources?: LiveSource[];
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

type SourceOutcome =
  | { id: string; ok: true; httpStatus: number; snapshot: Snapshot }
  | { id: string; ok: false; httpStatus: number | null; error: string };

async function readSource(source: LiveSource, observedAt: Date): Promise<SourceOutcome> {
  let fetched: FetchResult;
  try {
    fetched = await source.fetch();
  } catch (error) {
    return { id: source.id, ok: false, httpStatus: null, error: describe(error) };
  }
  if (fetched.httpStatus !== 200) {
    return { id: source.id, ok: false, httpStatus: fetched.httpStatus, error: `HTTP ${fetched.httpStatus}` };
  }
  try {
    return { id: source.id, ok: true, httpStatus: 200, snapshot: source.parse(fetched.body, observedAt) };
  } catch (error) {
    return { id: source.id, ok: false, httpStatus: fetched.httpStatus, error: describe(error) };
  }
}

function toPayloadLine(line: LineReport): IngestPayload["lines"][number] {
  return {
    line_id: line.lineId,
    name: line.name,
    color_hex: line.colorHex,
    status: line.status,
    status_text: line.statusText,
    detail_title: line.detailTitle,
    detail_text: line.detailText,
    indicator_hex: line.indicatorHex,
    source_updated_at: line.sourceUpdatedAt,
  };
}

/**
 * Monta o payload de uma rodada lendo todas as fontes em paralelo. Nunca
 * lança. A rodada é ok se ao menos uma fonte respondeu; as que falharam ficam
 * em `error`, e as linhas delas ficam de fora (o banco fecha o período delas
 * na última leitura, e o tempo sem leitura não conta como normal).
 */
export async function buildPayload(
  sources: LiveSource[] = DEFAULT_SOURCES,
  now: () => Date = () => new Date(),
): Promise<IngestPayload> {
  const observedAt = now();
  const startedMs = Date.now();
  const outcomes = await Promise.all(sources.map((source) => readSource(source, observedAt)));

  const lines = new Map<number, IngestPayload["lines"][number]>();
  for (const outcome of outcomes) {
    if (!outcome.ok) continue;
    for (const line of outcome.snapshot.lines) {
      if (!lines.has(line.lineId)) lines.set(line.lineId, toPayloadLine(line));
    }
  }

  const failures = outcomes.filter((o) => !o.ok);
  const primary = outcomes[0];
  return {
    source: sources.map((s) => s.id).join("+"),
    observed_at: observedAt.toISOString(),
    ok: failures.length < outcomes.length,
    http_status: primary?.httpStatus ?? null,
    duration_ms: Date.now() - startedMs,
    source_updated_at: primary?.ok ? primary.snapshot.sourceUpdatedAt : null,
    error: failures.length === 0 ? null : failures.map((f) => (outcomes.length > 1 ? `${f.id}: ${f.error}` : f.error)).join("; "),
    lines: [...lines.values()],
  };
}

/** Uma rodada completa: monta o payload e grava. */
export async function collectOnce(deps: CollectDeps): Promise<CollectOutcome> {
  const payload = await buildPayload(deps.sources, deps.now);
  const result = await deps.store(payload);
  return { payload, result };
}
