import { describe, expect, it } from "vitest";
import { STATION_ISSUES, STATION_OK, stationHighlights, type StationSummary } from "../../web/lib/ratings.ts";

const base: StationSummary = {
  station_id: "se", total: 5, normal: 1, lotada: 3, escada: 1, elevador: 0, acesso: 0, bilheteria: 0, last_at: new Date().toISOString(),
};

describe("relatos por estação", () => {
  it("códigos batem com o banco (0 normal, 1 a 5 problemas)", () => {
    expect(STATION_OK.value).toBe(0);
    expect(STATION_ISSUES.map((i) => i.value)).toEqual([1, 2, 3, 4, 5]);
  });

  it("destaca só os problemas relatados, do mais citado ao menos", () => {
    expect(stationHighlights(base).map((h) => [h.key, h.count])).toEqual([["lotada", 3], ["escada", 1]]);
    expect(stationHighlights({ ...base, lotada: 0, escada: 0 })).toEqual([]);
  });
});
