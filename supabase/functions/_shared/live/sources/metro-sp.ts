// Fonte: "Direto do Metrô", o quadro de situação das linhas no site do
// Metrô de São Paulo. Traz as linhas do Metrô (1, 2, 3, 15, 17) e também as
// concedidas que o site espelha (4-Amarela/ViaQuatro e 5-Lilás/ViaMobilidade).
//
// A página é HTML (WordPress), uma <li class="linha"> por linha:
//
//   <li class="linha list-group-item">
//     <div class="linha-numero" style="background-color: #171796">1</div>
//     <div class="linha-nome">Azul</div>
//     <div class="linha-situacao" title="Operação Normal">Operação Normal</div>
//     <div class="linha-info ..." data-bs-title="<div class='title' ...>Metrô</div>
//          <div class='description'>Situação Normal</div>
//          <div class='date'>(atualizado em 10/12/2026 10:21:03)</div>" ...></div>
//     <div class="linha-situacao-icon" style="background-color: #00E000; ..."></div>
//   </li>
//
// O parser é estrito de propósito: se a estrutura mudar, ele falha com
// SourceFormatError em vez de gravar lixo, e a falha fica registrada em
// `collector_runs` para aparecer no monitoramento.

import { normalizeStatus } from "../normalize.ts";
import type { LineReport, Snapshot } from "../types.ts";

export const METRO_SP_SOURCE = "metro-sp:direto-metro";
export const METRO_SP_URL =
  "https://www.metro.sp.gov.br/wp-content/themes/metrosp/direto-metro.php";

export class SourceFormatError extends Error {
  override name = "SourceFormatError";
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  "#39": "'",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    const key = code.toLowerCase();
    if (key in ENTITIES) return ENTITIES[key];
    if (key.startsWith("#x")) return String.fromCodePoint(parseInt(key.slice(2), 16));
    if (key.startsWith("#")) return String.fromCodePoint(parseInt(key.slice(1), 10));
    return match;
  });
}

/** Remove tags, decodifica entidades e colapsa espaços. */
function text(html: string | undefined | null): string {
  if (!html) return "";
  return decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function orNull(value: string): string | null {
  return value === "" ? null : value;
}

// Uma tag de abertura <div ...>, respeitando aspas: o balão de detalhe tem
// HTML (com ">") dentro de um atributo.
const DIV_OPEN = String.raw`<div(?:[^>"']|"[^"]*"|'[^']*')*>`;

function classRegex(cls: string): RegExp {
  return new RegExp(String.raw`\sclass\s*=\s*("[^"]*\b${cls}\b[^"]*"|'[^']*\b${cls}\b[^']*')`, "i");
}

/** Tag de abertura do primeiro <div> cuja classe contém exatamente `cls`. */
function divOpenTag(html: string, cls: string): string | null {
  const classRe = classRegex(cls);
  for (const match of html.matchAll(new RegExp(DIV_OPEN, "gi"))) {
    const tag = match[0];
    const classAttr = classRe.exec(tag);
    // `\b` aceita "linha-situacao" dentro de "linha-situacao-icon"; confere o token inteiro.
    if (classAttr && classAttr[1].slice(1, -1).split(/\s+/).includes(cls)) return tag;
  }
  return null;
}

/** Conteúdo do primeiro <div class="cls"> (as divs da fonte não se aninham). */
function divContent(html: string, cls: string): string | null {
  const tag = divOpenTag(html, cls);
  if (!tag) return null;
  const start = html.indexOf(tag) + tag.length;
  const end = html.indexOf("</div>", start);
  return end < 0 ? null : html.slice(start, end);
}

function attr(tag: string | null, name: string): string | null {
  if (!tag) return null;
  const re = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i");
  const m = re.exec(tag);
  if (!m) return null;
  return decodeEntities(m[2] ?? m[3] ?? "");
}

function backgroundHex(tag: string | null): string | null {
  const style = attr(tag, "style");
  const m = style ? /background-color\s*:\s*(#[0-9a-f]{3,8})/i.exec(style) : null;
  return m ? m[1].toLowerCase() : null;
}

/**
 * "10/12/2026 10:21:03" ou "10/12/2026 10:21" (horário de São Paulo) para
 * ISO 8601. São Paulo não tem horário de verão desde 2019: o fuso é -03:00.
 */
export function parseBrazilianDateTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!m) return null;
  const [, dd, mm, yyyy, hh, mi, ss = "00"] = m;
  // Date.parse aceita 31/02 e "corrige" para março; o Postgres rejeitaria e
  // derrubaria a rodada inteira. Confere campo a campo.
  const [d, mo, y, h, min, s] = [dd, mm, yyyy, hh, mi, ss].map(Number);
  const probe = new Date(Date.UTC(y, mo - 1, d, h, min, s));
  const valid =
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === mo - 1 &&
    probe.getUTCDate() === d &&
    probe.getUTCHours() === h &&
    probe.getUTCMinutes() === min &&
    probe.getUTCSeconds() === s;
  return valid ? `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}-03:00` : null;
}

/** Extrai as linhas da página. Lança SourceFormatError se a estrutura não bater. */
export function parseMetroSp(html: string, observedAt: Date = new Date()): Snapshot {
  const items = html.match(/<li[^>]*class=["'][^"']*\blinha\b[^"']*["'][^>]*>[\s\S]*?<\/li>/gi);
  if (!items || items.length === 0) {
    throw new SourceFormatError("nenhuma <li class=\"linha\"> encontrada na página");
  }

  const seen = new Set<number>();
  const lines: LineReport[] = items.map((item, index) => {
    const numberTag = divOpenTag(item, "linha-numero");
    const lineId = Number.parseInt(text(divContent(item, "linha-numero")), 10);
    if (!Number.isInteger(lineId) || lineId <= 0) {
      throw new SourceFormatError(`item ${index + 1}: número da linha ausente ou inválido`);
    }
    if (seen.has(lineId)) {
      throw new SourceFormatError(`linha ${lineId} aparece mais de uma vez`);
    }
    seen.add(lineId);

    const situacaoTag = divOpenTag(item, "linha-situacao");
    const statusText = text(divContent(item, "linha-situacao")) || text(attr(situacaoTag, "title"));
    if (!statusText) {
      throw new SourceFormatError(`linha ${lineId}: situação ausente`);
    }

    // O balão de detalhe é HTML dentro de um atributo.
    const tooltip = attr(divOpenTag(item, "linha-info"), "data-bs-title") ?? "";

    return {
      lineId,
      name: text(divContent(item, "linha-nome")),
      colorHex: backgroundHex(numberTag),
      statusText,
      status: normalizeStatus(statusText),
      detailTitle: orNull(text(divContent(tooltip, "title"))),
      detailText: orNull(text(divContent(tooltip, "description"))),
      indicatorHex: backgroundHex(divOpenTag(item, "linha-situacao-icon")),
      sourceUpdatedAt: parseBrazilianDateTime(text(divContent(tooltip, "date"))),
    };
  });

  const footer = /Atualizado:\s*([\d/]+\s+[\d:]+)/i.exec(html)?.[1];

  return {
    source: METRO_SP_SOURCE,
    observedAt: observedAt.toISOString(),
    sourceUpdatedAt: parseBrazilianDateTime(footer),
    lines,
  };
}

export interface FetchResult {
  httpStatus: number;
  body: string;
}

/** Baixa a página. Não interpreta nada: quem chama decide o que fazer com o status HTTP. */
export async function fetchMetroSp(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 15_000,
): Promise<FetchResult> {
  const response = await fetchImpl(METRO_SP_URL, {
    headers: {
      "user-agent": "next-station-collector/0.1",
      accept: "text/html",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { httpStatus: response.status, body: await response.text() };
}
