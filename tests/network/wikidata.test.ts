import { describe, expect, it } from "vitest";
import type { KnownLine } from "../../scripts/network/osm.ts";
import {
  adjacencyQuery,
  adjacencyStations,
  colorsQuery,
  detailsQuery,
  parseWikidata,
  parseWktPoint,
  type SparqlResponse,
} from "../../scripts/network/wikidata.ts";

// Respostas SINTÉTICAS no formato do SPARQL do Wikidata. Q-ids das linhas são
// os reais (WIKIDATA_LINES); os das estações, inventados.
const WD = "http://www.wikidata.org/entity/";
const L1 = "Q3362568";
const L3 = "Q3294315";
const L7 = "Q3296728";
const KNOWN: KnownLine[] = [
  { id: 1, name: "Azul", operatorId: "metro", mode: "metro" },
  { id: 3, name: "Vermelha", operatorId: "metro", mode: "metro" },
  { id: 7, name: "Rubi", operatorId: "cptm", mode: "commuter_rail" },
];

const sparql = (rows: Array<Record<string, string>>): SparqlResponse => ({
  results: { bindings: rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { value: v }]))) },
});
const adj = (st: string, other: string, line: string) => ({ st: WD + st, adj: WD + other, line: WD + line });
const IN_USE = WD + "Q55654238";
const BUILDING = WD + "Q12377751";
const station = (id: string, pt: string | null, lon: number, lat: number, state = IN_USE, en?: string) => ({
  st: WD + id,
  ...(pt ? { pt } : {}),
  ...(en ? { en } : {}),
  coord: `Point(${lon} ${lat})`,
  state,
});

const adjacency = sparql([
  // Linha 1: Luz - São Bento - Sé (vizinhança declarada dos dois lados)
  adj("Q1", "Q2", L1), adj("Q2", "Q1", L1), adj("Q2", "Q3", L1), adj("Q3", "Q2", L1),
  // Sé - Japão (em obra): fica de fora
  adj("Q3", "Q90", L1),
  // Linha 3: Sé - Pedro II - Brás, e um pátio na ponta
  adj("Q3", "Q4", L3), adj("Q4", "Q5", L3), adj("Q5", "Q91", L3),
  // Linha 7: Luz - Barra Funda - Água Branca + bifurcação inventada: pulada
  adj("Q6", "Q1", L7), adj("Q6", "Q7", L7), adj("Q6", "Q8", L7), adj("Q6", "Q9", L7),
  // Linha desconhecida: ignorada
  adj("Q1", "Q4", "Q999"),
]);

const details = sparql([
  station("Q1", "Estação da Luz", -46.635, -23.5355),
  station("Q2", "Estação São Bento", -46.634, -23.544),
  station("Q3", "Estação Sé", -46.6339, -23.5503),
  station("Q4", null, -46.627, -23.55, IN_USE, "Pedro II station"),
  station("Q5", "Estação Brás", -46.616, -23.545),
  station("Q6", "Terminal Intermodal Palmeiras-Barra Funda", -46.667, -23.526),
  station("Q7", "Estação Água Branca", -46.69, -23.52),
  station("Q8", "Estação Lapa (Linha 7)", -46.705, -23.52),
  station("Q9", "Estação Piqueri", -46.71, -23.51),
  station("Q90", "Estação Japão", -46.63, -23.56, BUILDING),
  station("Q91", "Pátio Belém", -46.6, -23.54),
]);

const colors = sparql([
  { line: WD + L1, hex: "0455A1" },
  { line: WD + L7, hex: "CA016B" },
]);

describe("consultas", () => {
  it("pedem as linhas conhecidas e as estações citadas", () => {
    expect(adjacencyQuery(KNOWN)).toContain(`wd:${L1} wd:${L3} wd:${L7}`);
    expect(colorsQuery(KNOWN)).toContain("P465");
    expect(adjacencyStations(adjacency)).toContain("Q90");
    expect(detailsQuery(["Q1", "Q2"])).toContain("VALUES ?st { wd:Q1 wd:Q2 }");
  });
});

describe("parseWktPoint", () => {
  it("lê longitude e latitude nessa ordem", () => {
    expect(parseWktPoint("Point(-46.6339 -23.5503)")).toEqual({ lon: -46.6339, lat: -23.5503 });
    expect(parseWktPoint("lixo")).toBeNull();
  });
});

describe("parseWikidata (sintético)", () => {
  const net = parseWikidata(adjacency, details, colors, KNOWN);
  const line = (id: number) => net.lines.find((l) => l.id === id);

  it("monta o traçado só com estações em uso", () => {
    expect(line(1)!.stations).toEqual(["luz", "sao-bento", "se"]);
    expect(line(3)!.stations).toEqual(["bras", "pedro-ii", "se"]);
  });

  it("usa o rótulo em inglês quando falta o português", () => {
    expect(net.stations.find((s) => s.wikidataId === "Q4")!.name).toBe("Pedro II");
  });

  it("pula a linha que não forma caminho simples, com aviso", () => {
    expect(line(7)).toBeUndefined();
    expect(net.warnings).toEqual([expect.stringMatching(/^Linha 7: .*bifurcações 1/)]);
  });

  it("une baldeações e guarda o item do Wikidata", () => {
    expect(net.stations.find((s) => s.id === "se")).toEqual({
      id: "se", name: "Sé", lat: -23.5503, lon: -46.6339, osmRef: null, wikidataId: "Q3",
    });
  });

  it("lê a cor da linha", () => {
    expect(line(1)!.colorHex).toBe("#0455a1");
    expect(line(3)!.colorHex).toBeNull();
  });

  it("recusa resposta sem bindings", () => {
    expect(() => parseWikidata({} as never, details)).toThrow(/bindings/);
  });
});
