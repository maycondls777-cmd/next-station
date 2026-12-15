import { describe, expect, it } from "vitest";
import { formatLinesParam, parseLinesParam } from "../../web/lib/network";

const ids = [1, 2, 3, 4, 5, 12, 15];

describe("?linhas=", () => {
  it("lê as linhas válidas na ordem, sem repetir", () => {
    expect(parseLinesParam("4,12,4", ids)).toEqual([4, 12]);
  });
  it("ignora linha inexistente e lixo", () => {
    expect(parseLinesParam("4,99,abc,,2.5, 3", ids)).toEqual([4, 3]);
  });
  it("vazio ou ausente vira nenhuma linha", () => {
    expect(parseLinesParam(null, ids)).toEqual([]);
    expect(parseLinesParam("", ids)).toEqual([]);
  });
  it("escreve em ordem crescente", () => {
    expect(formatLinesParam(new Set([12, 4, 1]))).toBe("1,4,12");
    expect(formatLinesParam([])).toBe("");
  });
});
