import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  buildPayload,
  collectOnce,
  DEFAULT_SOURCES,
  type LiveSource,
} from "../../supabase/functions/_shared/live/collect.ts";
import type { FetchResult } from "../../supabase/functions/_shared/live/sources/metro-sp.ts";
import { supabaseRpc, supabaseStore } from "../../supabase/functions/_shared/live/store.ts";

const html = readFileSync(new URL("../fixtures/direto-metro-2026-12-10-normal.html", import.meta.url), "utf8");
const motivaJson = readFileSync(new URL("../fixtures/motiva-ccrvm8e9-2026-12-10-normal.json", import.meta.url), "utf8");
const now = () => new Date("2026-12-10T13:22:00Z");

const [METRO, MOTIVA] = DEFAULT_SOURCES;
/** Só o "Direto do Metrô", com o fetch trocado. */
const metroOnly = (fetch: () => Promise<FetchResult>): LiveSource[] => [{ ...METRO, fetch }];
const ok = (body: string) => async () => ({ httpStatus: 200, body });

describe("buildPayload", () => {
  it("leitura boa vira payload em snake_case", async () => {
    const payload = await buildPayload(metroOnly(async () => ({ httpStatus: 200, body: html })), now);
    expect(payload.ok).toBe(true);
    expect(payload.error).toBeNull();
    expect(payload.observed_at).toBe("2026-12-10T13:22:00.000Z");
    expect(payload.lines).toHaveLength(7);
    expect(payload.lines[6]).toMatchObject({ line_id: 17, status: "special", status_text: "Operação Transitória" });
  });

  it("HTTP diferente de 200 vira falha registrável", async () => {
    const payload = await buildPayload(metroOnly(async () => ({ httpStatus: 503, body: "" })), now);
    expect(payload).toMatchObject({ ok: false, http_status: 503, error: "HTTP 503", lines: [] });
  });

  it("erro de rede vira falha registrável", async () => {
    const payload = await buildPayload(
      metroOnly(async () => {
        throw new TypeError("fetch failed");
      }),
      now,
    );
    expect(payload).toMatchObject({ ok: false, http_status: null, error: "TypeError: fetch failed" });
  });

  it("HTML fora do formato vira falha registrável", async () => {
    const payload = await buildPayload(metroOnly(async () => ({ httpStatus: 200, body: "<html></html>" })), now);
    expect(payload.ok).toBe(false);
    expect(payload.error).toMatch(/^SourceFormatError/);
  });
});

describe("buildPayload com as duas fontes", () => {
  const both = (metro: () => Promise<FetchResult>, motiva: () => Promise<FetchResult>): LiveSource[] => [
    { ...METRO, fetch: metro },
    { ...MOTIVA, fetch: motiva },
  ];

  it("junta as 7 linhas do Metrô com a 8 e a 9", async () => {
    const payload = await buildPayload(both(ok(html), ok(motivaJson)), now);
    expect(payload).toMatchObject({ ok: true, error: null, source: "metro-sp:direto-metro+motiva:ccrvm8e9" });
    expect(payload.lines.map((l) => l.line_id)).toEqual([1, 2, 3, 4, 5, 15, 17, 8, 9]);
  });

  it("linha repetida: vale a primeira fonte", async () => {
    const data = JSON.parse(motivaJson);
    data.data.concessoes[0].linhas[0].numero = "4";
    data.data.concessoes[0].linhas[0].statusLinha = { codigo: "Paralisada", status: "Paralisada" };
    const payload = await buildPayload(both(ok(html), ok(JSON.stringify(data))), now);
    expect(payload.lines.filter((l) => l.line_id === 4)).toHaveLength(1);
    expect(payload.lines.find((l) => l.line_id === 4)).toMatchObject({ status: "normal" });
  });

  it("uma fonte fora do ar: grava a outra e registra o erro", async () => {
    const payload = await buildPayload(both(ok(html), async () => ({ httpStatus: 502, body: "" })), now);
    expect(payload.ok).toBe(true);
    expect(payload.lines).toHaveLength(7);
    expect(payload.error).toBe("motiva:ccrvm8e9: HTTP 502");
  });

  it("fonte principal fora do ar: grava só a 8 e a 9", async () => {
    const payload = await buildPayload(both(async () => ({ httpStatus: 503, body: "" }), ok(motivaJson)), now);
    expect(payload).toMatchObject({ ok: true, http_status: 503, source_updated_at: null });
    expect(payload.lines.map((l) => l.line_id)).toEqual([8, 9]);
    expect(payload.error).toBe("metro-sp:direto-metro: HTTP 503");
  });

  it("todas fora do ar: rodada com falha", async () => {
    const payload = await buildPayload(
      both(
        async () => ({ httpStatus: 503, body: "" }),
        async () => {
          throw new TypeError("fetch failed");
        },
      ),
      now,
    );
    expect(payload).toMatchObject({ ok: false, lines: [] });
    expect(payload.error).toBe("metro-sp:direto-metro: HTTP 503; motiva:ccrvm8e9: TypeError: fetch failed");
  });
});

describe("collectOnce + supabaseStore", () => {
  it("chama a RPC ingest_snapshot com a chave de serviço", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ run_id: 1, ok: true, lines_seen: 7, changes: 7 }), { status: 200 }),
    );
    const store = supabaseStore(
      { url: "https://abc.supabase.co/", serviceKey: "eyJhbGciOi.fake.jwt" },
      fetchMock as unknown as typeof fetch,
    );
    const { result } = await collectOnce({ sources: metroOnly(ok(html)), store, now });

    expect(result.changes).toBe(7);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://abc.supabase.co/rest/v1/rpc/ingest_snapshot");
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe("eyJhbGciOi.fake.jwt");
    expect(headers.authorization).toBe("Bearer eyJhbGciOi.fake.jwt");
    expect(JSON.parse(init.body as string).p_snapshot.lines).toHaveLength(7);
  });

  it("chave nova (sb_secret_) vai só no apikey", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    await supabaseStore({ url: "http://x", serviceKey: "sb_secret_abc" }, fetchMock as unknown as typeof fetch)(
      await buildPayload(metroOnly(async () => ({ httpStatus: 200, body: html })), now),
    );
    const headers = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(headers.authorization).toBeUndefined();
  });

  it("erro da API sobe com o corpo da resposta", async () => {
    const fetchMock = vi.fn(async () => new Response('{"message":"permission denied"}', { status: 401 }));
    const store = supabaseStore({ url: "http://x", serviceKey: "k" }, fetchMock as unknown as typeof fetch);
    await expect(collectOnce({ sources: metroOnly(ok(html)), store, now })).rejects.toThrow(
      /ingest_snapshot respondeu HTTP 401: .*permission denied/,
    );
  });
});

describe("supabaseRpc", () => {
  it("chama a função pelo nome e devolve o JSON", async () => {
    const fetchMock = vi.fn(async () => new Response("true", { status: 200 }));
    const rpc = supabaseRpc({ url: "https://abc.supabase.co", serviceKey: "sb_secret_x" }, fetchMock as unknown as typeof fetch);
    await expect(rpc<boolean>("collector_secret_matches", { p_secret: "s" })).resolves.toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://abc.supabase.co/rest/v1/rpc/collector_secret_matches");
    expect(JSON.parse(init.body as string)).toEqual({ p_secret: "s" });
  });
});
