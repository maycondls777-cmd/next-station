import { describe, expect, it } from "vitest";
import { DISPATCH_MS, dispatchOrder, pickNext, STAGGER_MS, TRAINS, tripMs } from "../../web/lib/train-schedule.ts";

describe("agenda dos trens animados", () => {
  it("linhas seguidas não compartilham estação quando há alternativa", () => {
    const tracks = [
      { lineId: 1, stations: ["se", "luz", "paraiso"] },
      { lineId: 2, stations: ["paraiso", "consolacao"] },
      { lineId: 3, stations: ["se", "bras"] },
      { lineId: 4, stations: ["luz", "republica"] },
      { lineId: 9, stations: ["pinheiros", "osasco"] },
    ];
    const order = dispatchOrder(tracks);
    expect(order).toHaveLength(5);
    expect(new Set(order).size).toBe(5);
    const byId = new Map(tracks.map((t) => [t.lineId, t.stations]));
    // 1 cruza 2, 3 e 4: a seguinte tem que ser a 9
    expect(order.slice(0, 2)).toEqual([1, 9]);
    const shares = (a: number, b: number) => byId.get(a)!.some((s) => byId.get(b)!.includes(s));
    expect(shares(order[1], order[2])).toBe(false);
  });

  it("no ritmo normal a viagem acaba antes do próximo trem sair", () => {
    for (const n of [6, 18, 23, 40]) expect(tripMs(n, 1)).toBeLessThan(DISPATCH_MS);
    expect(tripMs(18, 0.45)).toBeGreaterThan(tripMs(18, 1));
  });

  it("três trens defasados e a escolha pula linhas ocupadas ou que cruzam", () => {
    expect(TRAINS).toBe(3);
    expect(STAGGER_MS * TRAINS).toBe(DISPATCH_MS);
    const order = [1, 9, 2, 3];
    const busy = new Set([9, 2]);
    expect(pickNext(order, 1, (id) => busy.has(id))).toBe(3);
    expect(pickNext(order, 0, () => true)).toBe(-1);
    expect(pickNext(order, 2, () => false)).toBe(2);
  });
});
