// Fonte: site da TIC Trens (www.tictrens.com.br), o mesmo JSON que a página
// chama no navegador. robots.txt permite (`User-agent: * Allow: /`).
//
// Os termos do site dizem que o conteúdo não pode ser reproduzido sem
// permissão expressa. O dono do produto decidiu usar a fonte com crédito e
// link, e pedir a permissão em paralelo (docs/PLANO.md). O site sempre mostra
// "Fonte: TIC Trens" nessas linhas.
//
// Dois endpoints, lidos como fontes separadas (uma falha não derruba a outra):
//
//   GET /helper/line-statuses
//     { "status": true, "data": [{ "type": "cptm", "dateUpdate": "...",
//         "listItem": [{ "id": "10", "line": "10 - Turquesa", "color": "Turquesa",
//           "status": "Operação Normal", "statusColor": "verde",
//           "description": "", "code": "10" }] }, ...] }
//     Grupos: metro, cptm, viamobilidade, viaquatro, linhaUni, triviatrens.
//     `code` é o número da linha (`id` nem sempre: a Linha 4 vem com id 10078).
//
//   GET /helper/owner-line-statuses  (Linha 7-Rubi, operada pela TIC Trens)
//     { "status": true, "data": [{ "id": 1, "type": "line",
//         "status": { "name": "Operação Normal", "statusCode": 1, "statusColor": "verde" },
//         "description": "Linha opera normalmente em toda sua extensão." }] }
//
// Daqui só entram as linhas que nenhuma outra fonte cobre: 6, 10, 11, 12 e 13
// pelo primeiro endpoint, 7 pelo segundo. `dateUpdate` é a hora da resposta,
// não da mudança de situação: não vira `sourceUpdatedAt`.

import { normalizeStatus } from "../normalize.ts";
import type { LineReport, Snapshot } from "../types.ts";
import { SourceFormatError, type FetchResult } from "./metro-sp.ts";

export const TIC_TRENS_BASE = "https://www.tictrens.com.br";
export const TIC_LINES_SOURCE = "tic-trens:line-statuses";
export const TIC_LINE7_SOURCE = "tic-trens:linha-7";

/** Linhas lidas de /helper/line-statuses. As demais já têm fonte própria. */
export const TIC_LINES = new Set([6, 10, 11, 12, 13]);

const GROUP_NAMES: Record<string, string> = {
  cptm: "CPTM",
  linhauni: "Linha Uni",
  triviatrens: "Trivia Trens",
};

const str = (value: unknown): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
const orNull = (value: string) => (value === "" ? null : value);

function parseJson(body: string): { status?: unknown; data?: unknown } {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw new SourceFormatError("resposta não é JSON");
  }
  if (!json || typeof json !== "object") throw new SourceFormatError("JSON vazio");
  const root = json as { status?: unknown; data?: unknown };
  if (root.status !== true || !Array.isArray(root.data)) throw new SourceFormatError("JSON sem data");
  return root;
}

/** "10 - Turquesa" / "Linha 6-Laranja" → nome da cor; senão o campo `color`. */
function lineName(item: { line?: unknown; color?: unknown }): string {
  const color = str(item.color);
  if (color) return color;
  const m = /-\s*(.+)$/.exec(str(item.line));
  return m ? m[1].trim() : "";
}

/** Interpreta /helper/line-statuses, só com as linhas de `TIC_LINES`. */
export function parseTicLines(body: string, observedAt: Date = new Date()): Snapshot {
  const root = parseJson(body);
  const lines: LineReport[] = [];
  const seen = new Set<number>();

  for (const group of root.data as Array<{ type?: unknown; listItem?: unknown }>) {
    if (!group || !Array.isArray(group.listItem)) continue;
    const operator = GROUP_NAMES[str(group.type).toLowerCase()] ?? null;
    for (const item of group.listItem as Array<Record<string, unknown>>) {
      const lineId = Number.parseInt(str(item?.code), 10);
      if (!TIC_LINES.has(lineId)) continue;
      if (seen.has(lineId)) throw new SourceFormatError(`linha ${lineId} aparece mais de uma vez`);
      seen.add(lineId);
      const statusText = str(item.status);
      if (!statusText) throw new SourceFormatError(`linha ${lineId}: situação ausente`);
      const description = str(item.description);
      lines.push({
        lineId,
        name: lineName(item),
        colorHex: null,
        statusText,
        status: normalizeStatus(statusText),
        detailTitle: operator,
        // A fonte às vezes repete a situação na descrição; aí não é detalhe.
        detailText: description && description.toLowerCase() !== statusText.toLowerCase() ? description : null,
        indicatorHex: null,
        sourceUpdatedAt: null,
      });
    }
  }
  if (lines.length === 0) throw new SourceFormatError("nenhuma das linhas 6, 10, 11, 12 e 13 na resposta");

  return { source: TIC_LINES_SOURCE, observedAt: observedAt.toISOString(), sourceUpdatedAt: null, lines };
}

/** Interpreta /helper/owner-line-statuses (Linha 7-Rubi). */
export function parseTicLine7(body: string, observedAt: Date = new Date()): Snapshot {
  const root = parseJson(body);
  const first = (root.data as Array<{ status?: { name?: unknown } | null; description?: unknown }>)[0];
  const statusText = str(first?.status?.name);
  if (!statusText) throw new SourceFormatError("linha 7: situação ausente");
  return {
    source: TIC_LINE7_SOURCE,
    observedAt: observedAt.toISOString(),
    sourceUpdatedAt: null,
    lines: [
      {
        lineId: 7,
        name: "Rubi",
        colorHex: null,
        statusText,
        status: normalizeStatus(statusText),
        detailTitle: "TIC Trens",
        detailText: orNull(str(first?.description)),
        indicatorHex: null,
        sourceUpdatedAt: null,
      },
    ],
  };
}

async function get(path: string, fetchImpl: typeof fetch, timeoutMs: number): Promise<FetchResult> {
  const response = await fetchImpl(`${TIC_TRENS_BASE}${path}`, {
    headers: { "user-agent": "next-station-collector/0.1", accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { httpStatus: response.status, body: await response.text() };
}

// Este endpoint junta várias operadoras na hora, sem cache, e levou de 6 a
// mais de 40 s em 15/12/2026 (não há versão por operadora mais rápida). Tem
// mais tempo que as outras fontes; o agendamento (pg_net) espera a rodada por
// COLLECTOR_BUDGET_MS, com folga para gravar no banco e enviar os alertas.
export const COLLECTOR_BUDGET_MS = 60_000;
export const TIC_LINES_TIMEOUT_MS = 50_000;
export const fetchTicLines = (fetchImpl: typeof fetch = fetch, timeoutMs = TIC_LINES_TIMEOUT_MS) =>
  get("/helper/line-statuses", fetchImpl, timeoutMs);

export const fetchTicLine7 = (fetchImpl: typeof fetch = fetch, timeoutMs = 15_000) =>
  get("/helper/owner-line-statuses", fetchImpl, timeoutMs);
