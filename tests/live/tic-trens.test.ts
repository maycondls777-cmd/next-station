import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { buildPayload, DEFAULT_SOURCES } from "../../supabase/functions/_shared/live/collect.ts";
import {
  fetchTicLine7,
  fetchTicLines,
  parseTicLine7,
  parseTicLines,
  TIC_LINE7_SOURCE,
  TIC_LINES_SOURCE,
} from "../../supabase/functions/_shared/live/sources/tic-trens.ts";

const lines = readFileSync(new URL("../fixtures/tic-trens-line-statuses-2026-12-15.json", import.meta.url), "utf8");
const owner = readFileSync(new URL("../fixtures/tic-trens-owner-line-statuses-2026-12-15.json", import.meta.url), "utf8");
const at = new Date("2026-12-15T18:37:30Z");

/** A resposta real com um item trocado. */
function withItem(type: string, code: string, patch: Record<string, unknown>) {
  const data = JSON.parse(lines);
  const group = data.data.find((g: { type: string }) => g.type === type);
  const item = group.listItem.find((i: { code: string }) => i.code === code);
  Object.assign(item, patch);
  return JSON.stringify(data);
}

describe("parseTicLines (resposta real de 15/12/2026)", () => {
  const snapshot = parseTicLines(lines, at);

  it("traz só as linhas sem outra fonte: 6, 10, 11, 12 e 13", () => {
    expect(snapshot.source).toBe(TIC_LINES_SOURCE);
    expect(snapshot.lines.map((l) => l.lineId).sort((a, b) => a - b)).toEqual([6, 10, 11, 12, 13]);
  });

  it("lê situação, nome e operador do grupo", () => {
    const l6 = snapshot.lines.find((l) => l.lineId === 6)!;
    expect(l6).toMatchObject({ name: "Laranja", statusText: "Operação Encerrada", status: "closed", detailTitle: "Linha Uni", detailText: null });
    const l10 = snapshot.lines.find((l) => l.lineId === 10)!;
    expect(l10).toMatchObject({ name: "Turquesa", status: "normal", detailTitle: "CPTM" });
    expect(snapshot.lines.find((l) => l.lineId === 12)!.detailTitle).toBe("Trivia Trens");
  });

  it("não usa dateUpdate (é a hora da resposta)", () => {
    expect(snapshot.sourceUpdatedAt).toBeNull();
    expect(snapshot.lines.every((l) => l.sourceUpdatedAt === null)).toBe(true);
  });

  it("guarda a descrição da falha e descarta a que só repete a situação", () => {
    const failing = parseTicLines(
      withItem("cptm", "10", { status: "Velocidade Reduzida", description: "Falha de sinalização entre Tamanduateí e Utinga." }),
      at,
    );
    expect(failing.lines.find((l) => l.lineId === 10)).toMatchObject({
      status: "reduced_speed",
      detailText: "Falha de sinalização entre Tamanduateí e Utinga.",
    });
    const echo = parseTicLines(withItem("cptm", "10", { description: "Operação Normal" }), at);
    expect(echo.lines.find((l) => l.lineId === 10)!.detailText).toBeNull();
  });

  it("rejeita formatos inesperados", () => {
    expect(() => parseTicLines("<html>", at)).toThrow(/não é JSON/);
    expect(() => parseTicLines(JSON.stringify({ status: false, data: [] }), at)).toThrow(/sem data/);
    expect(() => parseTicLines(JSON.stringify({ status: true, data: [] }), at)).toThrow(/nenhuma das linhas/);
    expect(() => parseTicLines(withItem("cptm", "10", { status: "" }), at)).toThrow(/situação ausente/);
  });
});

describe("parseTicLine7", () => {
  it("lê a Linha 7 com a descrição", () => {
    const s = parseTicLine7(owner, at);
    expect(s.source).toBe(TIC_LINE7_SOURCE);
    expect(s.lines).toEqual([
      {
        lineId: 7,
        name: "Rubi",
        colorHex: null,
        statusText: "Operação Normal",
        status: "normal",
        detailTitle: "TIC Trens",
        detailText: "Linha opera normalmente em toda sua extensão.",
        indicatorHex: null,
        sourceUpdatedAt: null,
      },
    ]);
  });
  it("rejeita resposta sem situação", () => {
    expect(() => parseTicLine7(JSON.stringify({ status: true, data: [{ status: null }] }), at)).toThrow(/situação ausente/);
  });
});

describe("fetch", () => {
  it("chama os endpoints da TIC Trens", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    await fetchTicLines(f as unknown as typeof fetch);
    await fetchTicLine7(f as unknown as typeof fetch);
    expect(f.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      "https://www.tictrens.com.br/helper/line-statuses",
      "https://www.tictrens.com.br/helper/owner-line-statuses",
    ]);
  });
});

describe("coletor com a TIC Trens", () => {
  const [METRO, MOTIVA, TIC, TIC7] = DEFAULT_SOURCES;
  const ok = (body: string) => async () => ({ httpStatus: 200, body });

  it("a TIC Trens não sobrescreve linhas de outra fonte e falha isolada não derruba a rodada", async () => {
    const payload = await buildPayload(
      [
        { ...METRO, fetch: async () => ({ httpStatus: 503, body: "" }) },
        { ...MOTIVA, fetch: async () => ({ httpStatus: 503, body: "" }) },
        { ...TIC, fetch: ok(lines) },
        { ...TIC7, fetch: async () => ({ httpStatus: 500, body: "" }) },
      ],
      () => at,
    );
    expect(payload.ok).toBe(true);
    expect(payload.lines.map((l) => l.line_id).sort((a, b) => a - b)).toEqual([6, 10, 11, 12, 13]);
    expect(payload.error).toContain("tic-trens:linha-7: HTTP 500");
    expect(payload.source).toBe("metro-sp:direto-metro+motiva:ccrvm8e9+tic-trens:line-statuses+tic-trens:linha-7");
  });
});

describe("tempo da rodada", () => {
  it("a fonte lenta cabe no tempo que o agendamento espera, com folga para gravar", async () => {
    const { COLLECTOR_BUDGET_MS, TIC_LINES_TIMEOUT_MS } = await import("../../supabase/functions/_shared/live/sources/tic-trens.ts");
    expect(TIC_LINES_TIMEOUT_MS).toBeGreaterThanOrEqual(45_000);
    expect(COLLECTOR_BUDGET_MS - TIC_LINES_TIMEOUT_MS).toBeGreaterThanOrEqual(10_000);
  });
  it("o agendamento usa o mesmo orçamento", async () => {
    const sql = readFileSync(new URL("../../supabase/migrations/20261215190000_collector_timeout.sql", import.meta.url), "utf8");
    const { COLLECTOR_BUDGET_MS } = await import("../../supabase/functions/_shared/live/sources/tic-trens.ts");
    expect(sql).toContain(`timeout_milliseconds := ${COLLECTOR_BUDGET_MS}`);
  });
});
