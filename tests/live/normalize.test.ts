import { describe, expect, it } from "vitest";
import { fold, normalizeStatus } from "../../supabase/functions/_shared/live/normalize.ts";

describe("normalizeStatus", () => {
  it.each([
    ["Operação Normal", "normal"],
    ["OPERAÇÃO NORMAL", "normal"],
    ["Velocidade Reduzida", "reduced_speed"],
    ["Maiores intervalos", "reduced_speed"],
    ["Operação Parcial", "partial"],
    ["Paralisada", "paralyzed"],
    ["Circulação interrompida", "paralyzed"],
    ["Operação Encerrada", "closed"],
    ["Dados Indisponíveis", "unavailable"],
    ["Operação Diferenciada", "special"],
    ["Operação Transitória", "special"],
    ["Atividade Programada", "special"],
    ["Operação Esquisita", "unknown"],
    ["", "unknown"],
  ] as const)("%s → %s", (text, expected) => {
    expect(normalizeStatus(text)).toBe(expected);
  });

  it("o mais grave vence em texto composto", () => {
    expect(normalizeStatus("Operação Normal após trecho paralisado")).toBe("paralyzed");
  });
});

describe("fold", () => {
  it("tira acentos, caixa e espaços extras", () => {
    expect(fold("  Operação   Transitória ")).toBe("operacao transitoria");
  });
});
