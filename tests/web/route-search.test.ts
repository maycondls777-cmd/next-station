import { describe, expect, it } from "vitest";
import { planRoutes, type LineCondition } from "../../web/lib/routing.ts";
import { describePlan, parseRouteSearch } from "../../web/lib/route-search.ts";
import type { Network } from "../../web/lib/network.ts";

// a --1-- b --1-- c ; c --2-- d ; d ~ e a pé ; e --3-- f
const pt = (x: number) => ({ lat: -23.55, lon: -46.63 + x * 0.0098 });
const station = (id: string, x: number, lines: number[]) => ({ id, name: id.toUpperCase(), wikidataId: null, lines, ...pt(x) });
const network: Network = {
  stations: Object.fromEntries(
    [station("a", 0, [1]), station("b", 1, [1]), station("c", 2, [1, 2]), station("d", 3, [2]), station("e", 3.2, [3]), station("f", 4, [3])].map((s) => [s.id, s]),
  ),
  lines: [
    { id: 1, name: "Linha 1", color: "#00f", operator: null, mode: "metro", stations: ["a", "b", "c"] },
    { id: 2, name: "Linha 2", color: "#0f0", operator: null, mode: "metro", stations: ["c", "d"] },
    { id: 3, name: "Linha 3", color: "#f00", operator: null, mode: "metro", stations: ["e", "f"] },
  ],
};
const normal: LineCondition = { usable: true, factor: 1, disruption: false, label: "Operação normal", unknown: false };
const conditions: Record<number, LineCondition> = {
  1: normal,
  2: { usable: true, factor: 1.3, disruption: true, label: "Velocidade reduzida", unknown: false },
};

describe("parseRouteSearch", () => {
  it("aceita entrada válida com preferência padrão", () => {
    expect(parseRouteSearch({ origin: "a", destination: "d" }, network)).toEqual({
      ok: true,
      value: { origin: "a", destination: "d", preference: "fastest" },
    });
  });

  it("rejeita corpo que não é objeto", () => {
    expect(parseRouteSearch([], network).ok).toBe(false);
    expect(parseRouteSearch(null, network).ok).toBe(false);
  });

  it("aponta cada campo inválido", () => {
    const r = parseRouteSearch({ origin: "A B", destination: "zz", preference: "teleporte" }, network);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.field)).toEqual(["origin", "destination", "preference"]);
  });

  it("rejeita origem igual ao destino", () => {
    const r = parseRouteSearch({ origin: "a", destination: "a" }, network);
    expect(r.ok).toBe(false);
  });
});

describe("describePlan", () => {
  const walks = [{ from: "d", to: "e", seconds: 240 }];

  it("monta os passos na ordem do trajeto, com nomes e avisos", () => {
    const input = { origin: "a", destination: "f", preference: "fastest" as const };
    const plan = planRoutes(network, "a", "f", { conditions, walks });
    const out = describePlan(plan, input, network, conditions);
    expect(out.origin).toEqual({ id: "a", name: "A" });
    const best = out.options[0];
    expect(best.steps.map((s) => [s.kind, s.from.id, s.to.id])).toEqual([
      ["ride", "a", "c"],
      ["transfer", "c", "c"],
      ["ride", "c", "d"],
      ["walk", "d", "e"],
      ["ride", "e", "f"],
    ]);
    expect(best.steps[0].stops).toBe(2);
    expect(best.minutes).toBe(Math.round(best.seconds / 60));
    expect(best.warnings).toContain("Linha 2: Velocidade reduzida.");
    expect(best.warnings.some((w) => w.includes("Linha 3"))).toBe(true); // sem condição = sem situação oficial
    expect(best.warnings.some((w) => w.includes("a pé"))).toBe(true);
    expect(out.notice).toMatch(/estimados/);
  });

  it("lista as linhas excluídas por estarem paralisadas", () => {
    const stopped = { ...conditions, 2: { usable: false, factor: 1, disruption: true, label: "Paralisada", unknown: false } };
    const plan = planRoutes(network, "a", "f", { conditions: stopped, walks });
    const out = describePlan(plan, { origin: "a", destination: "f", preference: "fastest" }, network, stopped);
    expect(out.options).toEqual([]);
    expect(out.excludedLines.map((l) => [l.id, l.status])).toEqual([[2, "Paralisada"]]);
  });
});
