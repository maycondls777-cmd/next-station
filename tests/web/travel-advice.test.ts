import { describe, expect, it } from "vitest";
import { daySegments, travelAdvice } from "../../web/lib/travel-advice.ts";

const sp = (iso: string) => new Date(`${iso}-03:00`);

describe("quando ir", () => {
  it("dia útil: faixas tranquilas entre os picos, dentro do horário do Metrô", () => {
    const a = travelAdvice(sp("2026-12-10T10:00"), [1]);
    expect(a.calmWindows).toEqual(["4h40–6h", "9h–12h", "14h–17h", "19h30–0h"]);
    expect(a.headline).toBe("Bom momento para ir");
    expect(a.detail).toContain("12h");
  });

  it("pico: sugere quando fica tranquilo", () => {
    const a = travelAdvice(sp("2026-12-10T18:00"), [1]);
    expect(a.level).toBe("intense");
    expect(a.detail).toContain("19h30");
  });

  it("perto do pico: saia agora", () => {
    expect(travelAdvice(sp("2026-12-10T16:30"), [1]).headline).toBe("Saia agora, se puder");
  });

  it("fechado de madrugada", () => {
    const a = travelAdvice(sp("2026-12-10T02:00"), [4]);
    expect(a.level).toBe("closed");
    expect(a.detail).toBe("Abre às 4h40.");
  });

  it("rota com várias linhas usa a janela comum; linha sem horário é sinalizada", () => {
    const a = travelAdvice(sp("2026-12-10T10:00"), [8, 17, 11]);
    expect(a.segments[0]).toEqual({ from: 0, to: 360, level: "closed" }); // 17 abre às 6h
    expect(a.segments.at(-1)).toEqual({ from: 22 * 60, to: 24 * 60, level: "closed" }); // e fecha às 22h
    expect(a.unknownHoursLines).toEqual([11]);
  });

  it("fim de semana: sem pico", () => {
    const a = travelAdvice(sp("2026-12-12T18:00"), [1]);
    expect(a.weekend).toBe(true);
    expect(a.level).toBe("calm");
  });

  it("segmentos cobrem o dia inteiro, sem buracos", () => {
    const s = daySegments({ open: 280, close: 1440 }, true);
    expect(s[0].from).toBe(0);
    expect(s.at(-1)!.to).toBe(1440);
    for (let i = 1; i < s.length; i++) expect(s[i].from).toBe(s[i - 1].to);
  });
});
