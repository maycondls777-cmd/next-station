import { describe, expect, it } from "vitest";
import { cellState, failBin, hourRange, peakHour, summarize } from "../../web/lib/heatmap.ts";
import type { HeatmapCell } from "../../web/lib/types.ts";

const cell = (p: Partial<HeatmapCell>): HeatmapCell => ({
  line_id: 3,
  day_of_week: 1,
  hour: 8,
  observed_seconds: 3600,
  service_seconds: 3600,
  normal_seconds: 3600,
  disrupted_seconds: 0,
  ...p,
});

describe("failBin", () => {
  it("classifica nas faixas da legenda", () => {
    expect(failBin(0)).toBe(0);
    expect(failBin(0.01)).toBe(1);
    expect(failBin(0.02)).toBe(1);
    expect(failBin(0.03)).toBe(2);
    expect(failBin(0.08)).toBe(3);
    expect(failBin(0.2)).toBe(4);
    expect(failBin(0.9)).toBe(5);
  });
});

describe("cellState", () => {
  it("sem célula ou sem observação = sem leitura", () => {
    expect(cellState(undefined).kind).toBe("no-data");
    expect(cellState(cell({ observed_seconds: 0, service_seconds: 0 })).kind).toBe("no-data");
  });
  it("observado mas sem operação = fora do horário", () => {
    expect(cellState(cell({ hour: 2, service_seconds: 0, normal_seconds: 0 })).kind).toBe("closed");
  });
  it("calcula a fração com falha", () => {
    const s = cellState(cell({ disrupted_seconds: 900, normal_seconds: 2700 }));
    expect(s).toMatchObject({ kind: "data", ratio: 0.25, bin: 4, disrupted: 900, service: 3600 });
  });
});

describe("summarize", () => {
  it("soma o tempo e escolhe a hora mais crítica com observação suficiente", () => {
    const s = summarize([
      cell({ day_of_week: 4, hour: 11, disrupted_seconds: 600 }), // 16,7%
      cell({ day_of_week: 5, hour: 11, disrupted_seconds: 3600 }),
      cell({ day_of_week: 5, hour: 12, service_seconds: 300, disrupted_seconds: 300 }), // 100%, mas só 5 min
      cell({ day_of_week: 6, hour: 3, service_seconds: 0, normal_seconds: 0 }),
    ]);
    expect(s.serviceSeconds).toBe(3600 * 2 + 300);
    expect(s.disruptedSeconds).toBe(600 + 3600 + 300);
    expect(s.worst).toEqual({ dow: 5, hour: 11, ratio: 1 });
    expect(s.coveredSlots).toBe(4);
  });
  it("sem falha nenhuma não aponta hora crítica", () => {
    const s = summarize([cell({})]);
    expect(s.ratio).toBe(0);
    expect(s.worst).toBeNull();
  });
  it("sem dados não inventa porcentagem", () => {
    expect(summarize([]).ratio).toBeNull();
  });
});

describe("eixo", () => {
  it("faixa de hora e pico típico", () => {
    expect(hourRange(23)).toBe("23h–0h");
    expect(peakHour(7)).toBe("peak");
    expect(peakHour(18)).toBe("peak");
    expect(peakHour(13)).toBe("moderate");
    expect(peakHour(3)).toBeNull();
  });
});
