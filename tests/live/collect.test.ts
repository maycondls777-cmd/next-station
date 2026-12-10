import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { buildPayload, collectOnce } from "../../supabase/functions/_shared/live/collect.ts";
import { supabaseRpc, supabaseStore } from "../../supabase/functions/_shared/live/store.ts";

const html = readFileSync(new URL("../fixtures/direto-metro-2026-12-10-normal.html", import.meta.url), "utf8");
const now = () => new Date("2026-12-10T13:22:00Z");

describe("buildPayload", () => {
  it("leitura boa vira payload em snake_case", async () => {
    const payload = await buildPayload(async () => ({ httpStatus: 200, body: html }), now);
    expect(payload.ok).toBe(true);
    expect(payload.error).toBeNull();
    expect(payload.observed_at).toBe("2026-12-10T13:22:00.000Z");
    expect(payload.lines).toHaveLength(7);
    expect(payload.lines[6]).toMatchObject({ line_id: 17, status: "special", status_text: "Operação Transitória" });
  });

  it("HTTP diferente de 200 vira falha registrável", async () => {
    const payload = await buildPayload(async () => ({ httpStatus: 503, body: "" }), now);
    expect(payload).toMatchObject({ ok: false, http_status: 503, error: "HTTP 503", lines: [] });
  });

  it("erro de rede vira falha registrável", async () => {
    const payload = await buildPayload(async () => {
      throw new TypeError("fetch failed");
    }, now);
    expect(payload).toMatchObject({ ok: false, http_status: null, error: "TypeError: fetch failed" });
  });

  it("HTML fora do formato vira falha registrável", async () => {
    const payload = await buildPayload(async () => ({ httpStatus: 200, body: "<html></html>" }), now);
    expect(payload.ok).toBe(false);
    expect(payload.error).toMatch(/^SourceFormatError/);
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
    const { result } = await collectOnce({ fetchSource: async () => ({ httpStatus: 200, body: html }), store, now });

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
      await buildPayload(async () => ({ httpStatus: 200, body: html }), now),
    );
    const headers = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(headers.authorization).toBeUndefined();
  });

  it("erro da API sobe com o corpo da resposta", async () => {
    const fetchMock = vi.fn(async () => new Response('{"message":"permission denied"}', { status: 401 }));
    const store = supabaseStore({ url: "http://x", serviceKey: "k" }, fetchMock as unknown as typeof fetch);
    await expect(collectOnce({ fetchSource: async () => ({ httpStatus: 200, body: html }), store, now })).rejects.toThrow(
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
