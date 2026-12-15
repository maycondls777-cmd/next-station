// Rede metropolitana: dados do cadastro (stations / line_stations) e o
// desenho esquemático. Funções puras, usadas no servidor e no cliente.
//
// O mapa é um DIAGRAMA: parte das coordenadas reais, mas comprime as
// distâncias a partir do centro (Sé) para o miolo, denso, caber junto com as
// pontas da CPTM. Direções são preservadas; escala e distâncias não.

import type { LineStatus } from "./types.ts";

export interface NetworkLine {
  id: number;
  name: string;
  color: string;
  operator: string | null;
  mode: string | null;
  /** Ids das estações em ordem, de uma ponta à outra. */
  stations: string[];
}

export interface NetworkStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  wikidataId: string | null;
  /** Linhas que param aqui, em ordem numérica. */
  lines: number[];
}

export interface Network {
  lines: NetworkLine[];
  stations: Record<string, NetworkStation>;
}

/** Situação ao vivo de uma linha, quando há fonte de status. */
export interface LiveLine {
  status: LineStatus | null;
  isStale: boolean;
  detail: string | null;
}

export function isInterchange(station: NetworkStation): boolean {
  return station.lines.length > 1;
}

export function networkStats(network: Network) {
  const stations = Object.values(network.stations);
  return {
    lines: network.lines.length,
    stations: stations.length,
    interchanges: stations.filter(isInterchange).length,
  };
}

/** Estação anterior e seguinte numa linha. */
export function neighbors(line: NetworkLine, stationId: string): { prev: string | null; next: string | null } {
  const i = line.stations.indexOf(stationId);
  if (i < 0) return { prev: null, next: null };
  return { prev: line.stations[i - 1] ?? null, next: line.stations[i + 1] ?? null };
}

// ---------------------------------------------------------------------------
// Desenho
// ---------------------------------------------------------------------------

/** Centro do diagrama: Sé. */
const CENTER = { lat: -23.5505, lon: -46.6333 };
/** < 1 comprime as pontas e abre o centro. */
const COMPRESSION = 0.6;

export interface Point {
  x: number;
  y: number;
}

export type MapMode = "schematic" | "geographic";

/** Metros a leste/sul da Sé (projeção local equiretangular). */
export function geographicPoint(lat: number, lon: number): Point {
  const rad = Math.PI / 180;
  return { x: (lon - CENTER.lon) * Math.cos(CENTER.lat * rad) * 111_320, y: (CENTER.lat - lat) * 110_574 };
}

/** Posição esquemática, centrada em (0, 0), em unidades arbitrárias. */
export function schematicPoint(lat: number, lon: number): Point {
  const rad = Math.PI / 180;
  const dx = (lon - CENTER.lon) * Math.cos(CENTER.lat * rad) * 111_320;
  const dy = (CENTER.lat - lat) * 110_574; // y cresce para o sul
  const r = Math.hypot(dx, dy);
  if (r === 0) return { x: 0, y: 0 };
  const scale = r ** COMPRESSION / r;
  return { x: dx * scale, y: dy * scale };
}

export interface Layout {
  /** Posição de cada estação, centrada no meio da rede. */
  points: Record<string, Point>;
  width: number;
  height: number;
  /** Trechos entre estações vizinhas e as linhas que passam por eles. */
  segments: Array<{ a: string; b: string; lines: number[] }>;
  /** Unidade = 1 metro (geográfico); null no esquemático, sem escala. */
  metersPerUnit: number | null;
  /** Projeta qualquer coordenada no mesmo espaço das estações (para o fundo). */
  project: (lat: number, lon: number) => Point;
}

/**
 * Esquemático: comprime as pontas para o centro caber (direções preservadas,
 * distâncias não). Geográfico: posições reais em escala, com régua.
 */
export function buildLayout(network: Network, mode: MapMode = "schematic"): Layout {
  const project = mode === "geographic" ? geographicPoint : schematicPoint;
  const raw: Record<string, Point> = {};
  for (const s of Object.values(network.stations)) raw[s.id] = project(s.lat, s.lon);

  const xs = Object.values(raw).map((p) => p.x);
  const ys = Object.values(raw).map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [cx, cy] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const points: Record<string, Point> = {};
  for (const [id, p] of Object.entries(raw)) points[id] = { x: p.x - cx, y: p.y - cy };

  // Trecho canônico (a < b), para linhas paralelas dividirem o mesmo eixo.
  const byKey = new Map<string, { a: string; b: string; lines: number[] }>();
  for (const line of network.lines) {
    for (let i = 1; i < line.stations.length; i++) {
      const [a, b] = [line.stations[i - 1], line.stations[i]].sort();
      const key = `${a}|${b}`;
      const seg = byKey.get(key) ?? { a, b, lines: [] };
      if (!seg.lines.includes(line.id)) seg.lines.push(line.id);
      byKey.set(key, seg);
    }
  }
  for (const seg of byKey.values()) seg.lines.sort((x, y) => x - y);

  return {
    points,
    width: maxX - minX,
    height: maxY - minY,
    segments: [...byKey.values()],
    metersPerUnit: mode === "geographic" ? 1 : null,
    project: (lat, lon) => {
      const p = project(lat, lon);
      return { x: p.x - cx, y: p.y - cy };
    },
  };
}

// ---------------------------------------------------------------------------
// Busca
// ---------------------------------------------------------------------------

/** Minúsculas, sem acento. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export type SearchResult =
  | { kind: "line"; line: NetworkLine }
  | { kind: "station"; station: NetworkStation };

/**
 * Linhas por número ou nome ("4", "linha 4", "amarela") e estações por nome,
 * sem acento. Começo de palavra vem antes de trecho no meio.
 */
export function searchNetwork(network: Network, query: string, limit = 8): SearchResult[] {
  const q = fold(query).replace(/^linha\s+/, "");
  if (!q) return [];

  const lines = network.lines
    .filter((l) => String(l.id) === q || fold(l.name).startsWith(q))
    .map((line): SearchResult => ({ kind: "line", line }));

  const rank = (name: string) => {
    const f = fold(name);
    if (f.startsWith(q)) return 0;
    if (f.split(/[\s-]+/).some((w) => w.startsWith(q))) return 1;
    if (f.includes(q)) return 2;
    return -1;
  };
  const stations = Object.values(network.stations)
    .map((station) => ({ station, r: rank(station.name) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || b.station.lines.length - a.station.lines.length || a.station.name.localeCompare(b.station.name, "pt-BR"))
    .map(({ station }): SearchResult => ({ kind: "station", station }));

  return [...lines, ...stations].slice(0, limit);
}

/** Texto escuro sobre cores claras (ex.: Amarela), claro sobre as demais. */
export function inkFor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.35 ? "#191919" : "#ffffff";
}

/** Lê `?linhas=4,12` mantendo só linhas que existem, sem repetir. */
export function parseLinesParam(value: string | null, validIds: Iterable<number>): number[] {
  if (!value) return [];
  const valid = new Set(validIds);
  const out: number[] = [];
  for (const part of value.split(",")) {
    const id = Number(part.trim());
    if (Number.isInteger(id) && valid.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/** Valor de `?linhas=` em ordem crescente; vazio quando nenhuma linha foi escolhida. */
export function formatLinesParam(ids: Iterable<number>): string {
  return [...ids].sort((a, b) => a - b).join(",");
}
