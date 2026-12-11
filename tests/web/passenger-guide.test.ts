import { describe, expect, it } from "vitest";
import { GUIDE, GUIDE_CHECKED, GUIDE_SOURCES } from "../../web/lib/passenger-guide.ts";

const OFFICIAL_HOSTS = new Set(["www.metro.sp.gov.br", "trilhos.motiva.com.br"]);

describe("guia do passageiro", () => {
  it("toda fonte é uma página oficial em https", () => {
    for (const s of Object.values(GUIDE_SOURCES)) {
      const u = new URL(s.url);
      expect(u.protocol).toBe("https:");
      expect(OFFICIAL_HOSTS.has(u.hostname)).toBe(true);
    }
  });

  it("todo bloco tem ao menos uma fonte, linhas e regras", () => {
    for (const section of GUIDE) {
      expect(section.blocks.length).toBeGreaterThan(0);
      for (const b of section.blocks) {
        expect(b.sources.length).toBeGreaterThan(0);
        for (const k of b.sources) expect(GUIDE_SOURCES[k]).toBeDefined();
        expect(b.lines.length).toBeGreaterThan(0);
        expect(b.items.length).toBeGreaterThan(0);
      }
    }
  });

  it("ids das seções são únicos e servem de âncora", () => {
    const ids = GUIDE.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("regras conferidas nas fontes oficiais", () => {
    const text = JSON.stringify(GUIDE);
    // Metrô: animais até 10 kg, proibidos nos picos de dias úteis.
    expect(text).toContain("das 6h às 10h e das 16h às 19h");
    expect(text).toContain("Até 10 kg");
    // Bicicleta: 4 por trem, último vagão; dobrável até 150 × 60 × 30 cm.
    expect(text).toContain("150 × 60 × 30 cm");
    expect(text).toContain("último vagão");
    expect(GUIDE_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
