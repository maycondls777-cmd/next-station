/**
 * Estações e traçados a partir do Wikidata (dados CC0).
 *
 * Duas consultas SPARQL:
 *   1. vizinhanças: "estação adjacente" (P197) com a linha no qualificador
 *      (P81 no Metrô, P1192 na CPTM/ViaMobilidade);
 *   2. detalhes de cada estação: nome, coordenada, situação (P5817).
 *
 * O traçado de uma linha é o caminho formado pelas vizinhanças entre
 * estações EM USO. Estação em obra, planejada ou pátio fica de fora; se o
 * que sobra não for um caminho simples (ramal, buraco), a linha é pulada
 * com aviso em vez de sair errada.
 */

import { cleanStationName, distanceMeters, normalizeColour, KNOWN_LINES, MERGE_WARN_METERS, stationSlug, type KnownLine, type Network, type NetStation } from "./osm.ts";

export const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";
export const WIKIDATA_CREDIT = "Wikidata (CC0)";

/** Item do Wikidata de cada linha. */
export const WIKIDATA_LINES: Readonly<Record<number, string>> = {
  1: "Q3362568",
  2: "Q588499",
  3: "Q3294315",
  4: "Q3308457",
  5: "Q3308465",
  6: "Q3293620",
  7: "Q3296728",
  8: "Q3296720",
  9: "Q5245848",
  10: "Q5245819",
  11: "Q5245830",
  12: "Q5245789",
  13: "Q6553067",
  15: "Q5430612",
  17: "Q5430578",
};

/** P5817 = "em uso". */
const IN_USE = "Q55654238";

export interface SparqlResponse {
  results: { bindings: Array<Record<string, { value: string } | undefined>> };
}

function qid(uri: string): string {
  return uri.slice(uri.lastIndexOf("/") + 1);
}

function lineValues(lines: readonly KnownLine[]): string {
  return lines
    .map((l) => WIKIDATA_LINES[l.id])
    .filter(Boolean)
    .map((q) => `wd:${q}`)
    .join(" ");
}

export function adjacencyQuery(lines: readonly KnownLine[] = KNOWN_LINES): string {
  return `SELECT ?st ?adj ?line WHERE {
  VALUES ?line { ${lineValues(lines)} }
  ?st p:P197 ?s . ?s ps:P197 ?adj .
  { ?s pq:P81 ?line } UNION { ?s pq:P1192 ?line }
}`;
}

/** Cor de cada linha (P465, "#rrggbb" sem o #). */
export function colorsQuery(lines: readonly KnownLine[] = KNOWN_LINES): string {
  return `SELECT ?line ?hex WHERE {
  VALUES ?line { ${lineValues(lines)} }
  ?line wdt:P465 ?hex .
}`;
}

export function detailsQuery(ids: readonly string[]): string {
  return `SELECT ?st ?pt ?en ?coord ?state WHERE {
  VALUES ?st { ${ids.map((q) => `wd:${q}`).join(" ")} }
  OPTIONAL { ?st wdt:P625 ?coord }
  OPTIONAL { ?st rdfs:label ?pt . FILTER(lang(?pt) = "pt") }
  OPTIONAL { ?st rdfs:label ?en . FILTER(lang(?en) = "en") }
  OPTIONAL { ?st wdt:P5817 ?state }
}`;
}

/** Ids de todas as estações citadas nas vizinhanças. */
export function adjacencyStations(adjacency: SparqlResponse): string[] {
  const ids = new Set<string>();
  for (const b of adjacency.results.bindings) {
    if (b.st) ids.add(qid(b.st.value));
    if (b.adj) ids.add(qid(b.adj.value));
  }
  return [...ids].sort();
}

interface Details {
  name: string;
  lat: number;
  lon: number;
  inUse: boolean;
}

/** "Point(-46.63 -23.55)" → { lat, lon }. */
export function parseWktPoint(wkt: string): { lat: number; lon: number } | null {
  const m = /^Point\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)$/i.exec(wkt.trim());
  return m ? { lon: Number(m[1]), lat: Number(m[2]) } : null;
}

function readDetails(details: SparqlResponse): Map<string, Partial<Details>> {
  const out = new Map<string, Partial<Details>>();
  for (const b of details.results.bindings) {
    if (!b.st) continue;
    const id = qid(b.st.value);
    const d = out.get(id) ?? {};
    // Rótulo em inglês costuma vir como "Pedro II station".
    const name = b.pt?.value ?? b.en?.value.replace(/\s+station$/i, "");
    if (name && !d.name) d.name = name;
    const at = b.coord && parseWktPoint(b.coord.value);
    if (at && d.lat === undefined) Object.assign(d, at);
    if (b.state && qid(b.state.value) === IN_USE) d.inUse = true;
    out.set(id, d);
  }
  return out;
}

export function parseWikidata(
  adjacency: SparqlResponse,
  details: SparqlResponse,
  colors: SparqlResponse = { results: { bindings: [] } },
  known: readonly KnownLine[] = KNOWN_LINES,
): Network {
  if (!adjacency?.results?.bindings || !details?.results?.bindings) {
    throw new Error("Resposta do Wikidata sem 'results.bindings'.");
  }
  const info = readDetails(details);
  const usable = (id: string) => {
    const d = info.get(id);
    return Boolean(d?.inUse && d.name && d.lat !== undefined && !/^p[aá]tio\b/i.test(d.name));
  };

  const byQid = new Map(Object.entries(WIKIDATA_LINES).map(([n, q]) => [q, Number(n)]));
  const colorOf = new Map<number, string>();
  for (const b of colors.results?.bindings ?? []) {
    const line = b.line && byQid.get(qid(b.line.value));
    const hex = normalizeColour(b.hex?.value);
    if (line !== undefined && hex && !colorOf.has(line)) colorOf.set(line, hex);
  }
  const graph = new Map<number, Map<string, Set<string>>>();
  for (const b of adjacency.results.bindings) {
    if (!b.st || !b.adj || !b.line) continue;
    const line = byQid.get(qid(b.line.value));
    if (line === undefined) continue;
    const [a, c] = [qid(b.st.value), qid(b.adj.value)];
    if (a === c || !usable(a) || !usable(c)) continue;
    const g = graph.get(line) ?? new Map<string, Set<string>>();
    for (const [x, y] of [[a, c], [c, a]] as const) {
      if (!g.has(x)) g.set(x, new Set());
      g.get(x)!.add(y);
    }
    graph.set(line, g);
  }

  const warnings: string[] = [];
  const stations = new Map<string, NetStation>();
  const lines: Network["lines"] = [];

  for (const line of known) {
    const g = graph.get(line.id);
    const ends = g ? [...g].filter(([, n]) => n.size === 1).map(([id]) => id) : [];
    const forks = g ? [...g].filter(([, n]) => n.size > 2).map(([id]) => id) : [];
    if (!g || ends.length !== 2 || forks.length) {
      warnings.push(`Linha ${line.id}: vizinhanças no Wikidata não formam um caminho simples (pontas ${ends.length}, bifurcações ${forks.length}); linha pulada.`);
      continue;
    }
    // Começa pela ponta de nome menor, para a ordem não depender da resposta.
    const name = (id: string) => cleanStationName(info.get(id)!.name!);
    let current = ends.sort((x, y) => stationSlug(name(x)).localeCompare(stationSlug(name(y))))[0];
    const path = [current];
    let previous: string | null = null;
    for (;;) {
      const next: string | undefined = [...g.get(current)!].find((n) => n !== previous);
      if (!next) break;
      previous = current;
      current = next;
      path.push(current);
    }
    if (path.length !== g.size) {
      warnings.push(`Linha ${line.id}: vizinhanças com ciclo ou trecho solto; linha pulada.`);
      continue;
    }

    const ids: string[] = [];
    for (const q of path) {
      const d = info.get(q)!;
      const clean = name(q);
      const id = stationSlug(clean);
      const existing = stations.get(id);
      if (!existing) {
        stations.set(id, { id, name: clean, lat: d.lat!, lon: d.lon!, osmRef: null, wikidataId: q });
      } else {
        const meters = distanceMeters(existing, { lat: d.lat!, lon: d.lon! });
        if (meters > MERGE_WARN_METERS) {
          warnings.push(`${clean}: pontos a ${Math.round(meters)} m entre linhas; unidos pelo nome, confira.`);
        }
      }
      if (ids.includes(id)) {
        warnings.push(`Linha ${line.id}: ${clean} aparece duas vezes; mantida a primeira.`);
        continue;
      }
      ids.push(id);
    }
    lines.push({ ...line, colorHex: colorOf.get(line.id) ?? null, stations: ids });
  }

  return {
    lines,
    stations: [...stations.values()].sort((a, b) => a.id.localeCompare(b.id)),
    warnings,
  };
}
