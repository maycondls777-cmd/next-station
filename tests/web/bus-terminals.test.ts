import { describe, expect, it } from "vitest";
import { BUS_TERMINALS, busTerminalsAt } from "../../web/lib/bus-terminals.ts";

describe("terminais de ônibus", () => {
  it("cada registro tem texto e fonte oficial https", () => {
    const hosts = new Set(["www.metro.sp.gov.br", "trilhos.motiva.com.br", "www.cptm.sp.gov.br"]);
    for (const [id, items] of Object.entries(BUS_TERMINALS)) {
      expect(id).toMatch(/^[a-z0-9-]+$/);
      expect(items.length).toBeGreaterThan(0);
      for (const b of items) {
        expect(b.text.length).toBeGreaterThan(5);
        // Sem link só o que a equipe informou, e o rótulo diz isso.
        if (b.source.url === null) {
          expect(b.source.label).toMatch(/sem página oficial/);
          continue;
        }
        const u = new URL(b.source.url);
        expect(u.protocol).toBe("https:");
        expect(hosts.has(u.host)).toBe(true);
      }
    }
  });

  it("estação sem menção oficial não aparece", () => {
    expect(busTerminalsAt("se")).toEqual([]);
    expect(busTerminalsAt("jabaquara")[0].text).toMatch(/Terminal Intermunicipal do Jabaquara/);
  });
});
