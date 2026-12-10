import { describe, expect, it } from "vitest";
import { peakAt, saoPauloClock } from "../../web/lib/peak.ts";

// São Paulo é UTC-3 (sem horário de verão desde 2019).
const sp = (iso: string) => new Date(`${iso}-03:00`);

describe("horário de pico", () => {
  it("lê o relógio no fuso de São Paulo", () => {
    expect(saoPauloClock(new Date("2026-12-10T10:30:00Z"))).toEqual({ weekday: 4, minutes: 7 * 60 + 30 });
  });

  it("manhã: pico e faixa mais intensa", () => {
    expect(peakAt(sp("2026-12-10T06:15")).level).toBe("peak");
    expect(peakAt(sp("2026-12-10T07:45")).level).toBe("intense");
    expect(peakAt(sp("2026-12-10T08:30")).level).toBe("peak");
    expect(peakAt(sp("2026-12-10T09:00")).level).toBe("off");
  });

  it("almoço moderado e tarde", () => {
    expect(peakAt(sp("2026-12-10T12:30")).level).toBe("moderate");
    expect(peakAt(sp("2026-12-10T17:10")).level).toBe("peak");
    expect(peakAt(sp("2026-12-10T18:00")).level).toBe("intense");
    expect(peakAt(sp("2026-12-10T19:29")).level).toBe("peak");
    expect(peakAt(sp("2026-12-10T19:30")).level).toBe("off");
  });

  it("entre-pico aponta o próximo pico do dia", () => {
    const p = peakAt(sp("2026-12-10T10:00"));
    expect(p.level).toBe("off");
    expect(p.next).toMatchObject({ window: "17h–19h30", day: "hoje" });
  });

  it("à noite aponta a manhã seguinte; sexta à noite aponta segunda", () => {
    expect(peakAt(sp("2026-12-10T21:00")).next).toMatchObject({ window: "6h–9h", day: "amanhã" });
    expect(peakAt(sp("2026-12-11T21:00")).next).toMatchObject({ window: "6h–9h", day: "segunda" });
  });

  it("fim de semana não tem pico", () => {
    const sab = peakAt(sp("2026-12-12T07:45"));
    expect(sab.level).toBe("off");
    expect(sab.label).toBe("Fim de semana");
    expect(peakAt(sp("2026-12-13T18:00")).next?.day).toBe("amanhã");
  });
});
