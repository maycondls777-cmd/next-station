import { beforeEach, describe, expect, it } from "vitest";
import { anonymize, checkLimit, clientIp, resetLimits } from "../../web/lib/rate-limit.ts";

describe("limite de requisições", () => {
  beforeEach(resetLimits);
  const limit = { max: 3, windowMs: 60_000 };

  it("bloqueia acima do limite e libera após a janela", () => {
    const t = 1_000_000;
    expect(checkLimit("s", "1.2.3.4", limit, t).ok).toBe(true);
    expect(checkLimit("s", "1.2.3.4", limit, t + 1).ok).toBe(true);
    expect(checkLimit("s", "1.2.3.4", limit, t + 2).ok).toBe(true);
    const blocked = checkLimit("s", "1.2.3.4", limit, t + 3);
    expect(blocked).toEqual({ ok: false, retryAfter: 60 });
    expect(checkLimit("s", "1.2.3.4", limit, t + 60_001).ok).toBe(true);
  });

  it("separa clientes e escopos", () => {
    for (let i = 0; i < 3; i++) checkLimit("s", "a", limit, 1);
    expect(checkLimit("s", "a", limit, 2).ok).toBe(false);
    expect(checkLimit("s", "b", limit, 2).ok).toBe(true);
    expect(checkLimit("outro", "a", limit, 2).ok).toBe(true);
  });

  it("não guarda o IP em texto", () => {
    expect(anonymize("203.0.113.9")).not.toContain("203");
    expect(anonymize("203.0.113.9")).toBe(anonymize("203.0.113.9"));
  });

  it("lê o IP dos cabeçalhos da borda", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
