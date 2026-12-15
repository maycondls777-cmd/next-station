import { describe, expect, it } from "vitest";
import { stationHealth } from "../../web/lib/network-live";
import type { LiveLine } from "../../web/lib/network";

const l = (status: LiveLine["status"], isStale = false): LiveLine => ({ status, isStale, detail: null });

describe("stationHealth", () => {
  it("verde quando a linha está normal", () => {
    expect(stationHealth([1], { 1: l("normal") })).toBe("ok");
  });
  it("vermelho quando alguma linha da integração tem problema", () => {
    expect(stationHealth([1, 2], { 1: l("normal"), 2: l("reduced_speed") })).toBe("problem");
    expect(stationHealth([3], { 3: l("partial") })).toBe("problem");
    expect(stationHealth([3], { 3: l("paralyzed") })).toBe("problem");
  });
  it("neutra sem leitura recente, encerrada, especial ou sem dado", () => {
    expect(stationHealth([1], { 1: l("normal", true) })).toBeNull();
    expect(stationHealth([1], { 1: l("closed") })).toBeNull();
    expect(stationHealth([1], { 1: l("special") })).toBeNull();
    expect(stationHealth([1], {})).toBeNull();
  });
  it("leitura antiga com problema não pinta de vermelho", () => {
    expect(stationHealth([1], { 1: l("paralyzed", true) })).toBeNull();
  });
});
