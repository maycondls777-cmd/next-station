import { describe, expect, it } from "vitest";
import { TRIBUTE, tributeActive } from "../../web/lib/tribute";

describe("mensagem de pesar", () => {
  it("fica no ar por cerca de 48 h a partir da publicação", () => {
    const published = Date.parse("2026-12-18T01:45:00Z");
    expect(tributeActive(published)).toBe(true);
    expect(tributeActive(published + 47 * 3600_000)).toBe(true);
    expect(tributeActive(published + 49 * 3600_000)).toBe(false);
  });
  it("some exatamente no prazo", () => {
    expect(tributeActive(TRIBUTE.until - 1)).toBe(true);
    expect(tributeActive(TRIBUTE.until)).toBe(false);
  });
});
