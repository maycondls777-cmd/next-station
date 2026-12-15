import { describe, expect, it } from "vitest";
import { buildCsp } from "../../web/lib/csp";

const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

describe("buildCsp", () => {
  it("sem chave do Maps: nenhum domínio do Google é liberado", () => {
    const csp = buildCsp({ supabaseOrigin: "https://x.supabase.co" });
    expect(csp).not.toMatch(/google|gstatic|ggpht/);
    expect(directive(csp, "script-src")).toBe("script-src 'self' 'unsafe-inline'");
    expect(directive(csp, "connect-src")).toBe("connect-src 'self' https://x.supabase.co https://tiles.openfreemap.org");
    // Mapa 3D: worker do MapLibre (blob:), sem repetir a origem.
    expect(directive(csp, "worker-src")).toBe("worker-src 'self' blob:");
    expect(directive(csp, "frame-src")).toBe("frame-src https://www.openstreetmap.org");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("com chave: libera só os domínios do Maps, sempre por https", () => {
    const csp = buildCsp({ googleMaps: true });
    expect(directive(csp, "script-src")).toContain("https://*.googleapis.com");
    expect(directive(csp, "img-src")).toContain("https://*.gstatic.com");
    expect(directive(csp, "connect-src")).toContain("https://*.googleapis.com");
    expect(directive(csp, "worker-src")).toBe("worker-src 'self' blob:");
    // Nenhum curinga sem esquema e nenhum 'unsafe-eval' em produção.
    expect(csp).not.toMatch(/ \*\.google/);
    expect(csp).not.toContain("'unsafe-eval'");
    // O resto continua fechado.
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "default-src")).toBe("default-src 'self'");
  });

  it("'unsafe-eval' só em desenvolvimento", () => {
    expect(directive(buildCsp({ isDev: true }), "script-src")).toContain("'unsafe-eval'");
    expect(buildCsp({ isDev: true })).not.toContain("upgrade-insecure-requests");
  });
});
