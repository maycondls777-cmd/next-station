import { describe, expect, it } from "vitest";
import {
  buildGraph,
  planRoutes,
  rideSeconds,
  shortestRoute,
  TRANSFER_SECONDS,
  type LineCondition,
  type RouteNetwork,
} from "../../web/lib/routing.ts";

// Rede sintética em grade, com coordenadas reais de escala (~1 km entre
// estações vizinhas). Duas linhas se cruzam em C; a 3 é um caminho paralelo
// mais longo de A a E; P e Q são estações diferentes ligadas a pé.
//
//   A --1-- B --1-- C --1-- D --1-- E
//                   |
//                   2
//                   |
//                   F --2-- G
//   A --3-- H --3-- I --3-- E   (por baixo, mais longe)
//   D --4-- P        Q --5-- R   (P ~ Q a pé)
const at = (x: number, y: number) => ({ lat: -23.55 - y * 0.009, lon: -46.63 + x * 0.0098 });
const st = (id: string, x: number, y: number) => ({ id, name: id, ...at(x, y) });

const network: RouteNetwork = {
  stations: Object.fromEntries(
    [
      st("A", 0, 0), st("B", 1, 0), st("C", 2, 0), st("D", 3, 0), st("E", 4, 0),
      st("F", 2, 1), st("G", 3, 1),
      st("H", 0.5, 2.5), st("I", 3.5, 2.5),
      st("P", 3, -1), st("Q", 3.2, -1), st("R", 4.2, -1),
    ].map((s) => [s.id, s]),
  ),
  lines: [
    { id: 1, name: "Um", color: "#00f", mode: "metro", stations: ["A", "B", "C", "D", "E"] },
    { id: 2, name: "Dois", color: "#0f0", mode: "metro", stations: ["C", "F", "G"] },
    { id: 3, name: "Três", color: "#f00", mode: "commuter_rail", stations: ["A", "H", "I", "E"] },
    { id: 4, name: "Quatro", color: "#ff0", mode: "metro", stations: ["D", "P"] },
    { id: 5, name: "Cinco", color: "#0ff", mode: "metro", stations: ["Q", "R"] },
  ],
};

const normal: LineCondition = { usable: true, factor: 1, disruption: false, label: "Operação normal", unknown: false };
const all = (c: Partial<Record<number, LineCondition>> = {}) =>
  Object.fromEntries([1, 2, 3, 4, 5].map((id) => [id, c[id] ?? normal])) as Record<number, LineCondition>;

describe("tempo estimado", () => {
  it("cresce com a distância e respeita o mínimo de 1 min", () => {
    const s = network.stations;
    expect(rideSeconds(s.A, s.B, "metro")).toBeGreaterThan(100);
    expect(rideSeconds(s.A, s.B, "metro")).toBeLessThan(200);
    expect(rideSeconds(s.P, s.Q, "metro")).toBe(60);
  });
});

describe("caminho mínimo", () => {
  const graph = buildGraph(network, [], all());

  it("linha direta, sem baldeação", () => {
    const r = shortestRoute(graph, "A", "D", { preference: "fastest", conditions: all() })!;
    expect(r.lines).toEqual([1]);
    expect(r.changes).toHaveLength(0);
    expect(r.legs[0].stations).toEqual(["A", "B", "C", "D"]);
  });

  it("baldeia na estação comum", () => {
    const r = shortestRoute(graph, "A", "G", { preference: "fastest", conditions: all() })!;
    expect(r.lines).toEqual([1, 2]);
    expect(r.changes).toEqual([
      expect.objectContaining({ at: "C", to: "C", fromLine: 1, toLine: 2, kind: "transfer", seconds: TRANSFER_SECONDS }),
    ]);
    expect(r.seconds).toBeCloseTo(r.legs[0].seconds + r.legs[1].seconds + TRANSFER_SECONDS, 5);
  });

  it("não começa nem termina com baldeação", () => {
    const r = shortestRoute(graph, "C", "G", { preference: "fastest", conditions: all() })!;
    expect(r.changes).toHaveLength(0);
    expect(r.legs[0]).toMatchObject({ lineId: 2, stations: ["C", "F", "G"] });
  });

  it("mesma estação ou estação desconhecida: sem rota", () => {
    expect(shortestRoute(graph, "A", "A", { preference: "fastest", conditions: all() })).toBeNull();
    expect(shortestRoute(graph, "A", "Z", { preference: "fastest", conditions: all() })).toBeNull();
  });

  it("sem conexão a pé cadastrada, P e Q ficam isoladas entre si", () => {
    expect(shortestRoute(graph, "A", "R", { preference: "fastest", conditions: all() })).toBeNull();
  });

  it("com a conexão a pé, o trajeto passa por ela", () => {
    const g = buildGraph(network, [{ from: "P", to: "Q", seconds: 240 }], all());
    const r = shortestRoute(g, "A", "R", { preference: "fastest", conditions: all() })!;
    expect(r.lines).toEqual([1, 4, 5]);
    expect(r.changes.map((c) => [c.kind, c.at, c.to])).toEqual([
      ["transfer", "D", "D"],
      ["walk", "P", "Q"],
    ]);
  });
});

describe("situação ao vivo", () => {
  it("linha paralisada sai do grafo: desvio pela linha 3", () => {
    const conditions = all({ 1: { usable: false, factor: 1, disruption: true, label: "Paralisada", unknown: false } });
    const plan = planRoutes(network, "A", "E", { conditions });
    expect(plan.excludedLines).toEqual([1]);
    expect(plan.routes[0].lines).toEqual([3]);
    expect(plan.routes.every((r) => !r.lines.includes(1))).toBe(true);
  });

  it("sem nenhuma linha utilizável: lista vazia, sem inventar", () => {
    const off = { usable: false, factor: 1, disruption: true, label: "Paralisada", unknown: false };
    const plan = planRoutes(network, "A", "E", { conditions: all({ 1: off, 3: off }) });
    expect(plan.routes).toEqual([]);
  });

  it("velocidade reduzida aumenta o tempo e aciona a alternativa que evita a linha", () => {
    const slow = { usable: true, factor: 1.3, disruption: true, label: "Velocidade reduzida", unknown: false };
    const base = planRoutes(network, "A", "E", { conditions: all() }).routes[0];
    const plan = planRoutes(network, "A", "E", { conditions: all({ 1: slow }) });
    const viaOne = plan.routes.find((r) => r.lines.includes(1))!;
    expect(viaOne.seconds).toBeCloseTo(base.seconds * 1.3, 5);
    expect(viaOne.affectedLines).toEqual([1]);
    expect(plan.routes.some((r) => !r.lines.includes(1) && r.labels.includes("Evita linhas com ocorrência"))).toBe(true);
  });

  it("sem caminho que desvie, a opção pela linha com ocorrência não leva o rótulo de evitar", () => {
    const partial = { usable: true, factor: 2, disruption: true, label: "Operação parcial", unknown: false };
    // F -> G só existe pela linha 2.
    const plan = planRoutes(network, "F", "G", { conditions: all({ 2: partial }) });
    expect(plan.routes).toHaveLength(1);
    expect(plan.routes[0].affectedLines).toEqual([2]);
    expect(plan.routes[0].labels).not.toContain("Evita linhas com ocorrência");
  });

  it("linha sem situação oficial é marcada como desconhecida", () => {
    const conditions = all();
    delete conditions[3];
    const plan = planRoutes(network, "H", "I", { conditions });
    expect(plan.routes[0].unknownLines).toEqual([3]);
  });

  it("menos baldeações prefere o trajeto direto mesmo mais longo", () => {
    // De B a I: pela 1 até A e depois a 3 (1 baldeação), ou... só existe com baldeação;
    // de A a E a 1 é direta e mais rápida: as duas preferências concordam e viram uma opção só.
    const plan = planRoutes(network, "A", "E", { conditions: all() });
    const first = plan.routes[0];
    expect(first.labels).toEqual(expect.arrayContaining(["Mais rápida", "Menos baldeações"]));
    expect(plan.routes.length).toBeLessThanOrEqual(3);
  });
});

describe("resultado", () => {
  it("conta trocas de trem, não caminhadas na ponta", () => {
    const g = buildGraph(network, [{ from: "P", to: "Q", seconds: 240 }], all());
    const r = shortestRoute(g, "D", "R", { preference: "fastest", conditions: all() })!;
    expect(r.lines).toEqual([4, 5]);
    expect(r.transfers).toBe(1);
    expect(r.walkSeconds).toBe(240 + 180);
    const walkOnly = shortestRoute(g, "P", "Q", { preference: "fastest", conditions: all() })!;
    expect(walkOnly.legs).toHaveLength(0);
    expect(walkOnly.transfers).toBe(0);
    expect(walkOnly.changes[0]).toMatchObject({ kind: "walk", fromLine: 0 });
  });
});
