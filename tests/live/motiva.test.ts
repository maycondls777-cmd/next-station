import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { fetchMotiva, MOTIVA_8E9, parseMotiva } from "../../supabase/functions/_shared/live/sources/motiva.ts";

const json = readFileSync(new URL("../fixtures/motiva-ccrvm8e9-2026-12-10-normal.json", import.meta.url), "utf8");
const at = new Date("2026-12-10T15:20:20Z");

/** A resposta real com a situação da linha 9 trocada. */
function withLine9(statusLinha: Record<string, unknown>) {
  const data = JSON.parse(json);
  data.data.concessoes[0].linhas[1].statusLinha = statusLinha;
  return JSON.stringify(data);
}

describe("parseMotiva (resposta real de 10/12/2026)", () => {
  const snapshot = parseMotiva(json, MOTIVA_8E9, at);

  it("traz as linhas 8 e 9", () => {
    expect(snapshot.source).toBe("motiva:ccrvm8e9");
    expect(snapshot.observedAt).toBe("2026-12-10T15:20:20.000Z");
    expect(snapshot.lines.map((l) => l.lineId)).toEqual([8, 9]);
  });

  it("lê nome, cor, situação e operador", () => {
    expect(snapshot.lines[0]).toEqual({
      lineId: 8,
      name: "Diamante",
      colorHex: "#afa690",
      statusText: "Operação Normal",
      status: "normal",
      detailTitle: "ViaMobilidade 8 e 9",
      detailText: null,
      indicatorHex: null,
      sourceUpdatedAt: null,
    });
  });

  it("não usa dataAtualizacao (é a hora da resposta, não da mudança)", () => {
    expect(snapshot.sourceUpdatedAt).toBeNull();
    expect(snapshot.lines.every((l) => l.sourceUpdatedAt === null)).toBe(true);
  });
});

describe("parseMotiva com falha", () => {
  it("velocidade reduzida com descrição", () => {
    const line = parseMotiva(
      withLine9({
        codigo: "VelocidadeReduzida",
        status: "Velocidade Reduzida",
        descricao: "Circulação com velocidade reduzida entre Osasco e Presidente Altino.",
      }),
      MOTIVA_8E9,
      at,
    ).lines[1];
    expect(line).toMatchObject({
      lineId: 9,
      status: "reduced_speed",
      statusText: "Velocidade Reduzida",
      detailText: "Circulação com velocidade reduzida entre Osasco e Presidente Altino.",
    });
  });

  it("sem texto, usa o código separado em palavras", () => {
    const line = parseMotiva(withLine9({ codigo: "OperacaoParcial", status: "", descricao: "" }), MOTIVA_8E9, at)
      .lines[1];
    expect(line).toMatchObject({ statusText: "Operacao Parcial", status: "partial", detailText: null });
  });

  it("situação desconhecida vira unknown, não erro", () => {
    const line = parseMotiva(withLine9({ codigo: "X", status: "Algo Novo" }), MOTIVA_8E9, at).lines[1];
    expect(line).toMatchObject({ status: "unknown", statusText: "Algo Novo" });
  });
});

describe("parseMotiva rejeita formato inesperado", () => {
  it.each([
    ["não JSON", "<html>erro</html>", /não é JSON/],
    ["status false", JSON.stringify({ status: false, data: null }), /data.concessoes/],
    ["outra concessão", JSON.stringify({ status: true, data: { concessoes: [{ uid: "CCRVQ", linhas: [] }] } }), /sem linhas/],
    ["sem situação", withLine9({ codigo: "", status: "" }), /linha 9: situação ausente/],
  ])("%s", (_, body, message) => {
    expect(() => parseMotiva(body, MOTIVA_8E9, at)).toThrow(message);
  });

  it("linha repetida", () => {
    const data = JSON.parse(json);
    data.data.concessoes[0].linhas[1].numero = "8";
    expect(() => parseMotiva(JSON.stringify(data), MOTIVA_8E9, at)).toThrow(/aparece mais de uma vez/);
  });
});

describe("fetchMotiva", () => {
  it("pede a concessão certa como JSON", async () => {
    const fetchMock = vi.fn(async () => new Response(json, { status: 200 }));
    const result = await fetchMotiva(MOTIVA_8E9, fetchMock as unknown as typeof fetch);
    expect(result.httpStatus).toBe(200);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://webapi.grupoccr.com.br/v1/mobility/public/line-status/current/concession/CCRVM8e9");
    expect((init.headers as Record<string, string>).accept).toBe("application/json");
  });
});
