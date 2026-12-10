import { describe, expect, it } from "vitest";
import { hoursOf, openAt, transfersAt } from "../../web/lib/operating-hours.ts";

const sp = (iso: string) => new Date(`${iso}-03:00`);

describe("horário de funcionamento", () => {
  it("Metrô: aberto 4h40–0h, fechado de madrugada", () => {
    expect(openAt(1, sp("2026-12-10T04:39")).state).toBe("closed");
    expect(openAt(1, sp("2026-12-10T04:40")).state).toBe("open");
    expect(openAt(1, sp("2026-12-10T23:59")).label).toBe("Aberta · até 0h");
    expect(openAt(1, sp("2026-12-11T00:10")).label).toBe("Fechada · abre às 4h40");
  });

  it("linhas 1, 2 e 3: madrugada de sábado para domingo 24 h", () => {
    expect(openAt(2, sp("2026-12-20T02:00")).state).toBe("open");
    expect(openAt(15, sp("2026-12-20T02:00")).state).toBe("closed");
    // Janeiro de 2027: o Metrô diz "até janeiro"; não afirmamos.
    expect(openAt(3, sp("2027-01-10T02:00")).state).toBe("unknown");
  });

  it("aviso pontual: Linha 15 fecha até 7h no domingo 13/12", () => {
    const info = openAt(15, sp("2026-12-13T06:00"));
    expect(info.state).toBe("closed");
    expect(info.label).toBe("Fechada · abre às 7h");
    expect(openAt(15, sp("2026-12-13T07:00")).state).toBe("open");
  });

  it("Linha 17: seg. a sáb. 6h–22h, domingo sem horário publicado", () => {
    expect(openAt(17, sp("2026-12-10T21:59")).state).toBe("open");
    expect(openAt(17, sp("2026-12-10T22:00")).label).toBe("Fechada · abre amanhã às 6h");
    expect(openAt(17, sp("2026-12-13T12:00")).state).toBe("unknown");
    expect(openAt(17, sp("2026-12-12T12:00")).notice).toMatch(/Congonhas e Campo Belo/);
  });

  it("Motiva 8 e 9 abrem às 4h", () => {
    expect(openAt(8, sp("2026-12-10T04:00")).state).toBe("open");
    expect(openAt(4, sp("2026-12-10T04:00")).state).toBe("closed");
  });

  it("CPTM: sem horário publicado, nunca inventa", () => {
    for (const id of [7, 10, 11, 12, 13]) {
      expect(hoursOf(id).kind).toBe("unpublished");
      expect(openAt(id, sp("2026-12-10T12:00")).state).toBe("unknown");
    }
  });
});

describe("integrações", () => {
  it("Sé: regra das linhas 1, 2 e 3", () => {
    expect(transfersAt("se", [1, 3]).map((t) => t.text)).toEqual([
      expect.stringContaining("embarque em qualquer estação dessas linhas até a 0h"),
    ]);
  });

  it("Tatuapé: janelas de dias úteis das linhas 11 e 12 e regra da CPTM", () => {
    const texts = transfersAt("tatuape", [3, 11, 12]).map((t) => t.text);
    expect(texts).toContain(
      "Bloqueio de transferência gratuita Metrô ↔ Linha 11: seg. a sex. 10h às 17h e 20h à 0h; sáb. 4h40 à 0h; dom. e feriados 4h40 à 0h.",
    );
    expect(texts.some((t) => t.startsWith("Na CPTM"))).toBe(true);
  });

  it("estação de uma linha só não tem regra", () => {
    expect(transfersAt("jabaquara", [1])).toEqual([]);
  });
});
