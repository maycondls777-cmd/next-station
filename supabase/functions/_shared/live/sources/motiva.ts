// Fonte: API pública de situação das linhas da Motiva (ex-CCR), a mesma que o
// site trilhos.motiva.com.br chama no navegador. Uma URL por concessão:
//
//   GET https://webapi.grupoccr.com.br/v1/mobility/public/line-status/current/concession/CCRVM8e9
//
//   { "status": true, "data": { "dataAtualizacao": "2026-12-10T12:20:20",
//       "concessoes": [{ "uid": "CCRVM8e9", "nome": "ViaMobilidade 8 e 9",
//         "linhas": [{ "numero": "8", "nome": "Diamante", "corRgb": "#AFA690",
//           "statusLinha": { "codigo": "OperacaoNormal", "status": "Operação Normal",
//                            "descricao": null } }, ...] }] } }
//
// Usamos só a concessão 8 e 9 (Diamante e Esmeralda). As linhas 4 e 5 também
// estão nessa API, mas já vêm do "Direto do Metrô", a fonte principal.
//
// `dataAtualizacao` é a hora da resposta, não a hora em que a situação mudou:
// por isso não vira `sourceUpdatedAt` das linhas.

import { normalizeStatus } from "../normalize.ts";
import type { LineReport, Snapshot } from "../types.ts";
import { SourceFormatError, type FetchResult } from "./metro-sp.ts";

export const MOTIVA_API = "https://webapi.grupoccr.com.br/v1/mobility/public/line-status/current/concession";
export const MOTIVA_8E9 = "CCRVM8e9";

export const motivaSourceId = (concession: string) => `motiva:${concession.toLowerCase()}`;

interface MotivaLine {
  numero?: unknown;
  nome?: unknown;
  corRgb?: unknown;
  statusLinha?: { codigo?: unknown; status?: unknown; descricao?: unknown } | null;
}

const str = (value: unknown): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
const orNull = (value: string) => (value === "" ? null : value);

/** "VelocidadeReduzida" → "Velocidade Reduzida": usado só se o texto vier vazio. */
const splitCode = (code: string) => code.replace(/([a-z])([A-Z])/g, "$1 $2");

/** Interpreta a resposta da API. Lança SourceFormatError se a estrutura não bater. */
export function parseMotiva(body: string, concession: string, observedAt: Date = new Date()): Snapshot {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw new SourceFormatError("resposta não é JSON");
  }
  const root = json as { status?: unknown; data?: { concessoes?: unknown } } | null;
  if (!root || root.status !== true || !Array.isArray(root.data?.concessoes)) {
    throw new SourceFormatError("JSON sem data.concessoes");
  }
  const concessoes = root.data.concessoes as Array<{ uid?: unknown; nome?: unknown; linhas?: unknown }>;
  const found = concessoes.find((c) => str(c?.uid).toLowerCase() === concession.toLowerCase());
  if (!found || !Array.isArray(found.linhas) || found.linhas.length === 0) {
    throw new SourceFormatError(`concessão ${concession} sem linhas`);
  }
  const operatorName = orNull(str(found.nome));

  const seen = new Set<number>();
  const lines: LineReport[] = (found.linhas as MotivaLine[]).map((line, index) => {
    const lineId = Number.parseInt(str(line?.numero), 10);
    if (!Number.isInteger(lineId) || lineId <= 0) {
      throw new SourceFormatError(`item ${index + 1}: número da linha ausente ou inválido`);
    }
    if (seen.has(lineId)) throw new SourceFormatError(`linha ${lineId} aparece mais de uma vez`);
    seen.add(lineId);

    const statusText = str(line.statusLinha?.status) || splitCode(str(line.statusLinha?.codigo));
    if (!statusText) throw new SourceFormatError(`linha ${lineId}: situação ausente`);

    const color = str(line.corRgb).toLowerCase();
    return {
      lineId,
      name: str(line.nome),
      colorHex: /^#[0-9a-f]{6}$/.test(color) ? color : null,
      statusText,
      status: normalizeStatus(statusText),
      detailTitle: operatorName,
      detailText: orNull(str(line.statusLinha?.descricao)),
      indicatorHex: null,
      sourceUpdatedAt: null,
    };
  });

  return {
    source: motivaSourceId(concession),
    observedAt: observedAt.toISOString(),
    sourceUpdatedAt: null,
    lines,
  };
}

/** Baixa a situação de uma concessão. */
export async function fetchMotiva(
  concession: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 15_000,
): Promise<FetchResult> {
  const response = await fetchImpl(`${MOTIVA_API}/${encodeURIComponent(concession)}`, {
    headers: { "user-agent": "next-station-collector/0.1", accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { httpStatus: response.status, body: await response.text() };
}
