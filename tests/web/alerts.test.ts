import { describe, expect, it } from "vitest";
import { base64UrlToBytes, EMPTY_PREFS, parsePrefs, wantedLines } from "../../web/lib/alerts.ts";

describe("preferências de alerta", () => {
  it("lê o formato salvo e descarta lixo", () => {
    expect(parsePrefs(null)).toEqual(EMPTY_PREFS);
    expect(parsePrefs("{quebrado")).toEqual(EMPTY_PREFS);
    expect(
      parsePrefs(JSON.stringify({ lines: [3, 3, "x", -1, 1.5, 15], routes: [{ key: "se>luz", lines: [1, 4] }, { key: 9 }, { key: "a>b", lines: [] }], syncedAt: 5 })),
    ).toEqual({ lines: [3, 15], routes: [{ key: "se>luz", lines: [1, 4] }], syncedAt: 5 });
  });
  it("une linhas seguidas e das rotas, sem repetir, no máximo 20", () => {
    expect(wantedLines({ lines: [3, 1], routes: [{ key: "a>b", lines: [1, 4] }], syncedAt: null })).toEqual([1, 3, 4]);
    expect(wantedLines({ lines: Array.from({ length: 30 }, (_, i) => i + 1), routes: [], syncedAt: null })).toHaveLength(20);
    expect(wantedLines(EMPTY_PREFS)).toEqual([]);
  });
  it("converte a chave VAPID (base64url) em bytes", () => {
    const bytes = Uint8Array.from({ length: 65 }, (_, i) => (i * 37) % 256);
    const b64url = Buffer.from(bytes).toString("base64url");
    expect([...base64UrlToBytes(b64url)]).toEqual([...bytes]);
  });
});
