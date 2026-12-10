import { describe, expect, it } from "vitest";
import {
  buildSeedSql,
  cleanStationName,
  distanceMeters,
  lineNumber,
  normalizeColour,
  parseNetwork,
  stationSlug,
  type KnownLine,
  type OsmElement,
} from "../../scripts/network/osm.ts";

// Rede SINTÉTICA, no formato do Overpass. Nomes reais, coordenadas e ids
// inventados: serve para testar as regras, não para conferir o mapa.
const node = (id: number, name: string | null, lat: number, lon: number, extra: Record<string, string> = {}): OsmElement => ({
  type: "node",
  id,
  lat,
  lon,
  tags: { ...(name ? { name } : {}), ...extra },
});
const stop = (ref: number) => ({ type: "node" as const, ref, role: "stop" });
const route = (id: number, tags: Record<string, string>, members: OsmElement["members"]): OsmElement => ({
  type: "relation",
  id,
  tags: { type: "route", ...tags },
  members,
});

const KNOWN: KnownLine[] = [
  { id: 1, name: "Azul", operatorId: "metro", mode: "metro" },
  { id: 3, name: "Vermelha", operatorId: "metro", mode: "metro" },
  { id: 7, name: "Rubi", operatorId: "cptm", mode: "commuter_rail" },
];

const elements: OsmElement[] = [
  node(1, "Estação Luz", -23.5355, -46.6350),
  node(2, "São Bento", -23.5440, -46.6340),
  node(3, "Sé", -23.5503, -46.6339),
  node(4, "Estação Sé", -23.5504, -46.6340), // outra plataforma, mesma estação
  node(5, "Pedro II", -23.5500, -46.6270),
  node(6, "Brás", -23.5450, -46.6160),
  node(7, "Luz", -23.5340, -46.6360), // plataforma da CPTM
  node(8, "Palmeiras–Barra Funda", -23.5260, -46.6670),
  node(9, null, -23.5300, -46.6500), // parada sem nome: ignorada
  { type: "way", id: 50, center: { lat: -23.5200, lon: -46.6900 }, tags: { name: "Água Branca" } },
  // Linha 1, sentido Jabaquara: Luz, São Bento, Sé (duas vezes seguidas = uma)
  route(100, { route: "subway", ref: "1", colour: "#0455A1" }, [stop(1), stop(2), stop(3), stop(4), { type: "way", ref: 999, role: "" }]),
  // Linha 1, expresso fictício com menos paradas: perde
  route(101, { route: "subway", ref: "1" }, [stop(1), stop(3)]),
  // Linha 3: Sé, Pedro II, Brás
  route(300, { route: "subway", name: "Linha 3 - Vermelha", colour: "EE372F" }, [stop(4), stop(5), stop(6)]),
  // Linha 7 só com plataformas e uma parada sem nome
  route(700, { route: "train", ref: "7", colour: "#CA016B" }, [
    { type: "node", ref: 9, role: "stop" },
    { type: "node", ref: 7, role: "platform" },
    { type: "node", ref: 8, role: "platform" },
    { type: "way", ref: 50, role: "platform" },
  ]),
  // VLT com ref "1": tipo de rota não aceito para a linha 1
  route(900, { route: "light_rail", ref: "1" }, [stop(1), stop(2), stop(3), stop(5), stop(6)]),
  // trem com ref "1": modo errado para o metrô
  route(901, { route: "train", ref: "1" }, [stop(1), stop(2), stop(3), stop(5), stop(6)]),
];

describe("limpeza de nomes", () => {
  it("tira o prefixo 'Estação' e uniformiza o hífen", () => {
    expect(cleanStationName("Estação Sé")).toBe("Sé");
    expect(cleanStationName("estacao  Luz ")).toBe("Luz");
    expect(cleanStationName("Palmeiras – Barra Funda")).toBe("Palmeiras-Barra Funda");
  });

  it("gera slug sem acento", () => {
    expect(stationSlug("Sé")).toBe("se");
    expect(stationSlug("Estação Palmeiras–Barra Funda")).toBe("palmeiras-barra-funda");
    expect(stationSlug("Brigadeiro Faria Lima")).toBe("brigadeiro-faria-lima");
    expect(stationSlug("Chácara Klabin")).toBe("chacara-klabin");
  });
});

describe("lineNumber", () => {
  it("lê o número no ref ou no nome", () => {
    expect(lineNumber({ ref: "7" })).toBe(7);
    expect(lineNumber({ ref: "L15" })).toBe(15);
    expect(lineNumber({ name: "Linha 4 - Amarela" })).toBe(4);
    expect(lineNumber({ name: "Metrô: Linha 2" })).toBe(2);
    expect(lineNumber({ name: "Expresso Turístico" })).toBeNull();
  });
});

describe("normalizeColour", () => {
  it("aceita #rrggbb, rrggbb e #rgb", () => {
    expect(normalizeColour("#CA016B")).toBe("#ca016b");
    expect(normalizeColour("ee372f")).toBe("#ee372f");
    expect(normalizeColour("#abc")).toBe("#aabbcc");
    expect(normalizeColour("red")).toBeNull();
    expect(normalizeColour(undefined)).toBeNull();
  });
});

describe("distanceMeters", () => {
  it("Sé → Pedro II dá uns 700 m", () => {
    const d = distanceMeters({ lat: -23.5503, lon: -46.6339 }, { lat: -23.55, lon: -46.627 });
    expect(d).toBeGreaterThan(650);
    expect(d).toBeLessThan(750);
  });
});

describe("parseNetwork (rede sintética)", () => {
  const net = parseNetwork({ elements }, KNOWN);
  const line = (id: number) => net.lines.find((l) => l.id === id)!;

  it("usa a relação com mais paradas e o tipo de rota certo", () => {
    expect(line(1).osmRelation).toBe(100);
    expect(line(1).stations).toEqual(["luz", "sao-bento", "se"]);
    expect(line(1).colorHex).toBe("#0455a1");
  });

  it("acha a linha pelo nome quando não há ref", () => {
    expect(line(3).stations).toEqual(["se", "pedro-ii", "bras"]);
    expect(line(3).colorHex).toBe("#ee372f");
  });

  it("cai para plataformas quando não há paradas suficientes", () => {
    expect(line(7).stations).toEqual(["luz", "palmeiras-barra-funda", "agua-branca"]);
  });

  it("une estações de mesmo nome entre linhas (baldeação)", () => {
    const ids = net.stations.map((s) => s.id);
    expect(ids).toEqual(["agua-branca", "bras", "luz", "palmeiras-barra-funda", "pedro-ii", "sao-bento", "se"]);
    const luz = net.stations.find((s) => s.id === "luz")!;
    expect(luz).toEqual({ id: "luz", name: "Luz", lat: -23.5355, lon: -46.635, osmRef: "node/1" });
    expect(net.stations.find((s) => s.id === "agua-branca")!.osmRef).toBe("way/50");
  });

  it("não avisa quando os pontos unidos estão perto", () => {
    expect(net.warnings).toEqual([]);
  });

  it("avisa quando falta linha ou os pontos unidos estão longe", () => {
    const far = elements.map((el) => (el.id === 7 && el.type === "node" ? { ...el, lat: -23.6 } : el));
    const res = parseNetwork({ elements: far }, [...KNOWN, { id: 13, name: "Jade", operatorId: "cptm", mode: "commuter_rail" }]);
    expect(res.warnings.some((w) => w.startsWith("Luz: pontos a"))).toBe(true);
    expect(res.warnings).toContain("Linha 13: nenhuma rota com 2+ paradas no OSM.");
    expect(res.lines.map((l) => l.id)).toEqual([1, 3, 7]);
  });

  it("recusa resposta sem elements", () => {
    expect(() => parseNetwork({} as never)).toThrow(/elements/);
  });
});

describe("buildSeedSql", () => {
  const net = parseNetwork({ elements }, KNOWN);
  const sql = buildSeedSql(net, "2026-12-10T00:00:00.000Z");

  it("insere linhas sem sobrescrever as existentes", () => {
    expect(sql).toContain("(7, 'Rubi', '#ca016b', 'cptm', 'commuter_rail')");
    expect(sql).toMatch(/insert into lines[\s\S]*?on conflict \(id\) do nothing;/);
  });

  it("insere estações com upsert e escapa aspas", () => {
    expect(sql).toContain("('sao-bento', 'São Bento', -23.544, -46.634, 'node/2', null)");
    const quoted = buildSeedSql(
      { lines: [], warnings: [], stations: [{ id: "d-pedro", name: "D'Pedro", lat: -23.5, lon: -46.6, osmRef: "node/1" }] },
      "x",
    );
    expect(quoted).toContain("'D''Pedro'");
  });

  it("troca o traçado inteiro das linhas importadas", () => {
    expect(sql).toContain("delete from line_stations where line_id in (1, 3, 7);");
    expect(sql).toContain("(3, 'se', 1),\n  (3, 'pedro-ii', 2),\n  (3, 'bras', 3)");
  });

  it("cita a fonte e a licença", () => {
    expect(sql).toContain("OpenStreetMap");
    expect(sql).toContain("ODbL");
  });
});

describe("SQL de carga sintético", () => {
  // tests/db/stations.test.sql aplica este arquivo num Postgres de verdade.
  it("bate com tests/fixtures/stations-seed-synthetic.sql", async () => {
    const { readFileSync, writeFileSync } = await import("node:fs");
    const path = new URL("../fixtures/stations-seed-synthetic.sql", import.meta.url);
    const sql = buildSeedSql(parseNetwork({ elements }, KNOWN), "2026-12-10T00:00:00.000Z");
    if (process.env.UPDATE_FIXTURES) writeFileSync(path, sql);
    expect(readFileSync(path, "utf8")).toBe(sql);
  });
});

describe("cleanStationName entre fontes", () => {
  it("tira Terminal Intermodal, 'da' do início e o parêntese do fim", () => {
    expect(cleanStationName("Terminal Intermodal Pinheiros")).toBe("Pinheiros");
    expect(cleanStationName("Estação da Luz")).toBe("Luz");
    expect(cleanStationName("Estação Lapa (Linha 7)")).toBe("Lapa");
    expect(cleanStationName("Palmeiras-Barra Funda (Metrô)")).toBe("Palmeiras-Barra Funda");
    expect(cleanStationName("Fazenda da Juta")).toBe("Fazenda da Juta");
  });
});
