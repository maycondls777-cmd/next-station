/**
 * Cadastro das estações a partir do OpenStreetMap.
 *
 * Funções puras: recebem a resposta JSON do Overpass e devolvem estações,
 * traçados e o SQL de carga. A busca na rede fica em scripts/import-stations.ts.
 *
 * Dados © colaboradores do OpenStreetMap, licença ODbL.
 */

import { fold } from "../../supabase/functions/_shared/live/normalize.ts";

/** Grande São Paulo, com folga. Mesma caixa do check em `stations`. */
export const BBOX = { south: -24.1, west: -47.1, north: -23.2, east: -46.2 } as const;

export const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

/** Rotas de trilho com seus membros: paradas como nó, plataformas com centro. */
export function overpassQuery(): string {
  const { south, west, north, east } = BBOX;
  return `[out:json][timeout:180];
relation["type"="route"]["route"~"^(subway|monorail|train)$"](${south},${west},${north},${east})->.routes;
.routes out body;
node(r.routes);
out body;
way(r.routes);
out center tags;`;
}

export type OsmMode = "metro" | "monorail" | "commuter_rail";

export interface KnownLine {
  id: number;
  name: string;
  operatorId: string;
  mode: OsmMode;
}

/**
 * Linhas que entram no cadastro. Nome, operador e modo ficam aqui porque o
 * OSM escreve de jeitos variados ("Linha 7 - Rubi", "CPTM 7"...); a cor vem
 * do OSM, mas só é usada se a linha ainda não existir no banco.
 */
export const KNOWN_LINES: readonly KnownLine[] = [
  { id: 1, name: "Azul", operatorId: "metro", mode: "metro" },
  { id: 2, name: "Verde", operatorId: "metro", mode: "metro" },
  { id: 3, name: "Vermelha", operatorId: "metro", mode: "metro" },
  { id: 4, name: "Amarela", operatorId: "viaquatro", mode: "metro" },
  { id: 5, name: "Lilás", operatorId: "viamobilidade", mode: "metro" },
  { id: 6, name: "Laranja", operatorId: "linhauni", mode: "metro" },
  { id: 7, name: "Rubi", operatorId: "cptm", mode: "commuter_rail" },
  { id: 8, name: "Diamante", operatorId: "viamobilidade", mode: "commuter_rail" },
  { id: 9, name: "Esmeralda", operatorId: "viamobilidade", mode: "commuter_rail" },
  { id: 10, name: "Turquesa", operatorId: "cptm", mode: "commuter_rail" },
  { id: 11, name: "Coral", operatorId: "cptm", mode: "commuter_rail" },
  { id: 12, name: "Safira", operatorId: "cptm", mode: "commuter_rail" },
  { id: 13, name: "Jade", operatorId: "cptm", mode: "commuter_rail" },
  { id: 15, name: "Prata", operatorId: "metro", mode: "monorail" },
  { id: 17, name: "Ouro", operatorId: "metro", mode: "monorail" },
];

/** Tipos de rota do OSM aceitos para cada modo (o VLT de Santos fica de fora). */
const ROUTE_TYPES: Record<OsmMode, ReadonlySet<string>> = {
  metro: new Set(["subway"]),
  monorail: new Set(["monorail", "subway"]),
  commuter_rail: new Set(["train"]),
};

/** Cor de linha nova quando o OSM não traz `colour`. */
export const FALLBACK_COLOR = "#8f8f8c";

export interface OsmMember {
  type: "node" | "way" | "relation";
  ref: number;
  role: string;
}

export interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  tags?: Record<string, string>;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  members?: OsmMember[];
}

export interface OverpassResponse {
  elements: OsmElement[];
}

export interface NetStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** De onde veio o ponto: 'node/123' no OSM ou 'Q123' no Wikidata. */
  osmRef: string | null;
  wikidataId?: string | null;
}

export interface NetLine extends KnownLine {
  colorHex: string | null;
  /** Relação escolhida (a com mais paradas), para conferência. */
  osmRelation?: number;
  /** Ids das estações, em ordem. */
  stations: string[];
}

export interface Network {
  lines: NetLine[];
  stations: NetStation[];
  warnings: string[];
}

/** Acima disso, dois pontos com o mesmo nome provavelmente não são a mesma estação. */
export const MERGE_WARN_METERS = 800;

const STOP_ROLES = new Set(["stop", "stop_entry_only", "stop_exit_only"]);
const PLATFORM_ROLES = new Set(["platform", "platform_entry_only", "platform_exit_only"]);

/**
 * Nome limpo, igual entre fontes e linhas:
 * "Estação Sé" → "Sé"; "Estação da Luz" → "Luz";
 * "Terminal Intermodal Pinheiros" → "Pinheiros"; "Lapa (Linha 7)" → "Lapa";
 * "Palmeiras–Barra Funda" → "Palmeiras-Barra Funda".
 */
export function cleanStationName(raw: string): string {
  return raw
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/^\s*esta[cç][aã]o\s+/i, "")
    .replace(/^\s*terminal intermodal\s+/i, "")
    .replace(/^\s*d[ao]\s+(?=\p{Lu})/u, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** "Palmeiras-Barra Funda" → "palmeiras-barra-funda". */
export function stationSlug(name: string): string {
  return fold(cleanStationName(name))
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Número da linha a partir de `ref` ("7", "L7", "Linha 7") ou do nome. */
export function lineNumber(tags: Record<string, string>): number | null {
  for (const text of [tags.ref, tags.name]) {
    if (!text) continue;
    const match = /^\s*(?:l(?:inha)?\s*)?(\d{1,2})\b/i.exec(text) ?? /\blinha\s+(\d{1,2})\b/i.exec(text);
    if (match) return Number(match[1]);
  }
  return null;
}

/** "#CA016B" / "ca016b" → "#ca016b"; o resto → null. */
export function normalizeColour(colour: string | undefined): string | null {
  if (!colour) return null;
  const hex = colour.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((c) => c + c).join("")}`;
  return null;
}

/** Distância em metros (haversine). */
export function distanceMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

interface Stop {
  name: string;
  lat: number;
  lon: number;
  osmRef: string;
}

function point(el: OsmElement): { lat: number; lon: number } | null {
  if (typeof el.lat === "number" && typeof el.lon === "number") return { lat: el.lat, lon: el.lon };
  if (el.center) return el.center;
  return null;
}

/** Paradas de uma relação, em ordem, sem repetir a mesma estação em sequência. */
function routeStops(rel: OsmElement, index: Map<string, OsmElement>): Stop[] {
  const members = rel.members ?? [];
  const pick = (roles: Set<string>) =>
    members.filter((m) => roles.has(m.role) && m.type !== "relation");
  let chosen = pick(STOP_ROLES);
  if (chosen.length < 2) chosen = pick(PLATFORM_ROLES);

  const stops: Stop[] = [];
  for (const member of chosen) {
    const el = index.get(`${member.type}/${member.ref}`);
    const name = el?.tags?.name;
    const at = el && point(el);
    if (!el || !name || !at) continue;
    const clean = cleanStationName(name);
    if (!stationSlug(clean)) continue;
    if (stops.length && stationSlug(stops[stops.length - 1].name) === stationSlug(clean)) continue;
    stops.push({ name: clean, ...at, osmRef: `${el.type}/${el.id}` });
  }
  return stops;
}

/**
 * Monta a rede. Para cada linha conhecida usa a relação com mais paradas
 * (o serviço "parador"; expressos pulam estações). Estações de linhas
 * diferentes com o mesmo nome viram uma só: é assim que nascem as baldeações.
 */
export function parseNetwork(osm: OverpassResponse, known: readonly KnownLine[] = KNOWN_LINES): Network {
  if (!osm || !Array.isArray(osm.elements)) throw new Error("Resposta do Overpass sem 'elements'.");

  const index = new Map<string, OsmElement>();
  for (const el of osm.elements) index.set(`${el.type}/${el.id}`, el);

  const knownById = new Map(known.map((l) => [l.id, l]));
  const best = new Map<number, { rel: OsmElement; stops: Stop[] }>();
  for (const rel of osm.elements) {
    if (rel.type !== "relation" || rel.tags?.type !== "route") continue;
    const id = lineNumber(rel.tags);
    const line = id === null ? undefined : knownById.get(id);
    if (!line || !ROUTE_TYPES[line.mode].has(rel.tags.route ?? "")) continue;
    const stops = routeStops(rel, index);
    const current = best.get(line.id);
    if (!current || stops.length > current.stops.length || (stops.length === current.stops.length && rel.id < current.rel.id)) {
      best.set(line.id, { rel, stops });
    }
  }

  const warnings: string[] = [];
  const stations = new Map<string, NetStation>();
  const lines: NetLine[] = [];

  for (const line of known) {
    const found = best.get(line.id);
    if (!found || found.stops.length < 2) {
      warnings.push(`Linha ${line.id}: nenhuma rota com 2+ paradas no OSM.`);
      continue;
    }
    const ids: string[] = [];
    for (const stop of found.stops) {
      const id = stationSlug(stop.name);
      const existing = stations.get(id);
      if (!existing) {
        stations.set(id, { id, name: stop.name, lat: stop.lat, lon: stop.lon, osmRef: stop.osmRef });
      } else {
        const meters = distanceMeters(existing, stop);
        if (meters > MERGE_WARN_METERS) {
          warnings.push(`${stop.name}: pontos a ${Math.round(meters)} m entre linhas; unidos pelo nome, confira.`);
        }
      }
      if (ids.includes(id)) {
        warnings.push(`Linha ${line.id}: ${stop.name} aparece duas vezes; mantida a primeira.`);
        continue;
      }
      ids.push(id);
    }
    const colorHex = normalizeColour(found.rel.tags?.colour);
    if (!colorHex) warnings.push(`Linha ${line.id}: relação sem 'colour'; se for nova, entra com ${FALLBACK_COLOR}.`);
    lines.push({ ...line, colorHex, osmRelation: found.rel.id, stations: ids });
  }

  return {
    lines,
    stations: [...stations.values()].sort((a, b) => a.id.localeCompare(b.id)),
    warnings,
  };
}

function sqlText(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlNullable(value: string | null | undefined): string {
  return value ? sqlText(value) : "null";
}

function sqlNumber(value: number): string {
  return Number(value.toFixed(7)).toString();
}

/**
 * SQL de carga, idempotente. Linhas que já existem ficam como estão (nome e
 * cor oficiais vêm da fonte de status); linhas novas entram com a cor do OSM.
 * O traçado de cada linha importada é substituído por inteiro.
 */
export const OSM_CREDIT = "OpenStreetMap (© colaboradores do OpenStreetMap, ODbL)";

export function buildSeedSql(network: Network, generatedAt: string, source: string = OSM_CREDIT): string {
  const out: string[] = [
    "-- Gerado por scripts/import-stations.ts. Não edite à mão: rode o script de novo.",
    `-- Fonte: ${source}, lido em ${generatedAt}.`,
    "",
  ];

  if (network.lines.length) {
    out.push("insert into lines (id, name, color_hex, operator_id, mode) values");
    out.push(
      network.lines
        .map((l) => `  (${l.id}, ${sqlText(l.name)}, ${sqlText(l.colorHex ?? FALLBACK_COLOR)}, ${sqlText(l.operatorId)}, '${l.mode}')`)
        .join(",\n"),
    );
    out.push("on conflict (id) do nothing;", "");
  }

  if (network.stations.length) {
    out.push("insert into stations (id, name, lat, lon, osm_ref, wikidata_id) values");
    out.push(
      network.stations
        .map((s) => `  (${sqlText(s.id)}, ${sqlText(s.name)}, ${sqlNumber(s.lat)}, ${sqlNumber(s.lon)}, ${sqlNullable(s.osmRef)}, ${sqlNullable(s.wikidataId)})`)
        .join(",\n"),
    );
    out.push(
      "on conflict (id) do update set",
      "  name = excluded.name, lat = excluded.lat, lon = excluded.lon,",
      "  osm_ref = coalesce(excluded.osm_ref, stations.osm_ref),",
      "  wikidata_id = coalesce(excluded.wikidata_id, stations.wikidata_id)",
      "where (stations.name, stations.lat, stations.lon, stations.osm_ref, stations.wikidata_id)",
      "  is distinct from (excluded.name, excluded.lat, excluded.lon, excluded.osm_ref, excluded.wikidata_id);",
      "",
    );
  }

  if (network.lines.length) {
    out.push(`delete from line_stations where line_id in (${network.lines.map((l) => l.id).join(", ")});`, "");
    out.push("insert into line_stations (line_id, station_id, seq) values");
    out.push(
      network.lines
        .flatMap((l) => l.stations.map((s, i) => `  (${l.id}, ${sqlText(s)}, ${i + 1})`))
        .join(",\n") + ";",
    );
  }

  return out.join("\n") + "\n";
}
