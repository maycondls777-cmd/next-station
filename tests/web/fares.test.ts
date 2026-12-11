import { describe, expect, it } from "vitest";
import { FARE, brl, compareFares, fidelityPlan } from "../../web/lib/fares.ts";

describe("tarifas", () => {
  it("valores do quadro oficial (centavos)", () => {
    expect(FARE.unitario).toBe(540);
    expect(FARE.m50).toBe(23400);
    expect(FARE.mensal).toBe(26243);
    expect(brl(FARE.integrado).replace(/\s/g, " ")).toBe("R$ 9,38");
  });

  it("Fidelidade: menor custo cobrindo as viagens", () => {
    expect(fidelityPlan(8)).toEqual({ cents: 4000, packs: [{ name: "M8", count: 1 }], spare: 0 });
    expect(fidelityPlan(50).cents).toBe(23400);
    // 1 viagem: unitário é mais barato que um M8.
    expect(fidelityPlan(1)).toEqual({ cents: 540, packs: [{ name: "Unitário", count: 1 }], spare: 0 });
    // 44 viagens: o M50 (234,00) sai mais barato que 2× M20 + ... (cobre e sobram 6).
    const p44 = fidelityPlan(44);
    expect(p44.cents).toBeLessThanOrEqual(23400);
  });

  it("2 viagens × 22 dias só trilhos: ordena do mais barato e conta certo", () => {
    const opts = compareFares({ mode: "rail", tripsPerDay: 2, daysPerMonth: 22, earlyTrips: 0, student: false });
    const unit = opts.find((o) => o.id === "unitario")!;
    expect(unit.monthCents).toBe(44 * 540);
    expect(opts.find((o) => o.id === "24h")!.monthCents).toBe(22 * 2050);
    for (let i = 1; i < opts.length; i++) {
      if (opts[i].fits && opts[i - 1].fits) expect(opts[i].monthCents).toBeGreaterThanOrEqual(opts[i - 1].monthCents);
    }
  });

  it("Madrugador e limite do Mensal", () => {
    const opts = compareFares({ mode: "bus", tripsPerDay: 12, daysPerMonth: 10, earlyTrips: 1, student: false });
    expect(opts.find((o) => o.id === "integrado")!.monthCents).toBe(10 * (834 + 11 * 938));
    const mensal = opts.find((o) => o.id === "mensal-integrado")!;
    expect(mensal.fits).toBe(false);
    expect(opts[opts.length - 1].fits).toBe(false);
  });
});

import { PURCHASE_CHANNELS, channelFor } from "../../web/lib/fares.ts";

describe("onde comprar", () => {
  it("links oficiais em https", () => {
    const hosts = new Set(["www.boradetop.com.br", "bilheteunico.sptrans.com.br", "www.metro.sp.gov.br", "estudante.sptrans.com.br"]);
    for (const c of PURCHASE_CHANNELS) {
      const u = new URL(c.link.url);
      expect(u.protocol).toBe("https:");
      expect(hosts.has(u.host)).toBe(true);
    }
  });
  it("cada opção da calculadora aponta para um canal", () => {
    expect(channelFor("unitario")?.id).toBe("qr");
    expect(channelFor("fidelidade")?.id).toBe("fidelidade");
    expect(channelFor("mensal-integrado")?.id).toBe("bilhete-unico");
    expect(channelFor("escolar")?.id).toBe("estudante");
  });
});
