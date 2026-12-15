import { describe, expect, it } from "vitest";
import { buildMetroGeometry, METRO_DEFAULTS, stationX } from "../../web/lib/metro-geometry";

describe("buildMetroGeometry", () => {
  it("linha reta: distâncias iguais às diferenças de altura", () => {
    const g = buildMetroGeometry([
      { y: 10, depth: 0 },
      { y: 50, depth: 0 },
      { y: 90, depth: 0 },
    ]);
    expect(g.stations.map((s) => s.x)).toEqual([METRO_DEFAULTS.baseX, METRO_DEFAULTS.baseX, METRO_DEFAULTS.baseX]);
    expect(g.lengths).toEqual([0, 40, 80]);
    expect(g.total).toBe(80);
    expect(g.d).toBe("M14 10 L14 50 L14 90");
  });

  it("ramificação: estação deslocada, com trecho diagonal e cantos curvos", () => {
    const g = buildMetroGeometry([
      { y: 10, depth: 0 },
      { y: 50, depth: 1 },
      { y: 90, depth: 0 },
    ]);
    expect(g.stations[1].x).toBe(stationX(1));
    expect(g.d).toContain("Q");
    // Mais longo que a reta, mais curto que um "L" sem diagonal.
    expect(g.lengths[1]).toBeGreaterThan(40);
    expect(g.lengths[1]).toBeLessThan(40 + METRO_DEFAULTS.step);
    // Distâncias crescentes e última = total.
    expect(g.lengths[2]).toBeGreaterThan(g.lengths[1]);
    expect(g.lengths[2]).toBeCloseTo(g.total, 5);
  });

  it("lista vazia e estação única", () => {
    expect(buildMetroGeometry([]).total).toBe(0);
    const one = buildMetroGeometry([{ y: 20, depth: 0 }]);
    expect(one.lengths).toEqual([0]);
    expect(one.d).toBe("M14 20");
  });
});

describe("medidas inválidas", () => {
  it("NaN e Infinity não chegam ao atributo d", () => {
    const g = buildMetroGeometry([
      { y: 10, depth: 0 },
      { y: Number.NaN, depth: 0 },
      { y: Infinity, depth: 1 },
      { y: 60, depth: 0 },
    ]);
    expect(g.d).not.toMatch(/NaN|Infinity/);
    expect(g.lengths.every(Number.isFinite)).toBe(true);
    expect(Number.isFinite(g.total)).toBe(true);
  });
  it("profundidade negativa, fracionária ou NaN vira nível válido", () => {
    expect(stationX(-3)).toBe(METRO_DEFAULTS.baseX);
    expect(stationX(1.7)).toBe(METRO_DEFAULTS.baseX + METRO_DEFAULTS.step);
    expect(stationX(Number.NaN)).toBe(METRO_DEFAULTS.baseX);
  });
});
