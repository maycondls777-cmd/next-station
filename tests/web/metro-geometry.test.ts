import { describe, expect, it } from "vitest";
import { buildMetroGeometry, METRO_DEFAULTS, pickActiveIndex, stationX } from "../../web/lib/metro-geometry";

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

describe("pickActiveIndex", () => {
  it("escolhe a última seção que já passou do deslocamento", () => {
    expect(pickActiveIndex([-300, -20, 400], 120, false)).toBe(1);
    expect(pickActiveIndex([300, 600], 120, false)).toBe(0);
  });
  it("no fim da página, a última seção existente", () => {
    expect(pickActiveIndex([-900, -500, 600, null], 120, true)).toBe(2);
  });
});
