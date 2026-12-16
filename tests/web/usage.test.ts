import { describe, expect, it } from "vitest";
import { isBot, normalizePath, referrerHost } from "../../web/lib/usage";
import { readFileSync } from "node:fs";

const CHROME = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

describe("contagem de visitas", () => {
  it("robôs e ferramentas não contam", () => {
    expect(isBot(CHROME)).toBe(false);
    for (const ua of [null, "", "Googlebot/2.1", "facebookexternalhit/1.1 (preview)", "curl/8.0", "Mozilla/5.0 HeadlessChrome/131"]) {
      expect(isBot(ua)).toBe(true);
    }
  });

  it("guarda só o caminho, sem query", () => {
    expect(normalizePath("/linha/7?x=1#a")).toBe("/linha/7");
    expect(normalizePath("/rede/")).toBe("/rede");
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("https://evil.com/")).toBeNull();
    expect(normalizePath("//evil.com")).toBeNull();
    expect(normalizePath("/<script>")).toBeNull();
    expect(normalizePath(42)).toBeNull();
    expect(normalizePath(`/${"a".repeat(200)}`)).toBeNull();
  });

  it("origem externa, ignorando o próprio site", () => {
    expect(referrerHost("https://www.instagram.com/p/abc", "www.nextsampa.online")).toBe("www.instagram.com");
    expect(referrerHost("https://www.nextsampa.online/rede", "www.nextsampa.online")).toBeNull();
    expect(referrerHost("https://nextsampa.online/", "www.nextsampa.online")).toBeNull();
    expect(referrerHost("lixo", "www.nextsampa.online")).toBeNull();
    expect(referrerHost("", "www.nextsampa.online")).toBeNull();
  });

  it("o banco não grava IP nem navegador, e apaga o sal do dia anterior", () => {
    const sql = readFileSync(new URL("../../supabase/migrations/20261216120000_site_usage.sql", import.meta.url), "utf8");
    expect(sql).not.toMatch(/create table[^;]*\b(ip|user_agent)\b/i);
    expect(sql).toContain("delete from public.usage_salts where day < d - 1");
    expect(sql).toContain("delete from public.usage_visitors where day < d");
    expect(sql).toMatch(/revoke all on function public\.usage_report\(date\) from public, anon, authenticated/);
  });
});

import { isUsageEvent, USAGE_EVENTS } from "../../web/lib/usage-events";

describe("eventos de uso", () => {
  it("aceita só os eventos conhecidos, os mesmos que o banco aceita", () => {
    expect(isUsageEvent("instalar_toque")).toBe(true);
    expect(isUsageEvent("qualquer")).toBe(false);
    expect(isUsageEvent(1)).toBe(false);
    const sql = readFileSync(new URL("../../supabase/migrations/20261216150000_support_events.sql", import.meta.url), "utf8");
    for (const name of USAGE_EVENTS) expect(sql).toContain(`'${name}'`);
  });
});

import { PROMPT_AFTER_MS, PROMPT_EVERY_MS, shouldPrompt } from "../../web/lib/feedback-prompt";

describe("pedido de avaliação", () => {
  const now = Date.UTC(2026, 11, 16, 15);
  it("só depois de 5 minutos de uso", () => {
    expect(shouldPrompt(PROMPT_AFTER_MS - 1, null, now)).toBe(false);
    expect(shouldPrompt(PROMPT_AFTER_MS, null, now)).toBe(true);
  });
  it("no máximo a cada 5 dias", () => {
    expect(shouldPrompt(PROMPT_AFTER_MS, now - PROMPT_EVERY_MS + 1000, now)).toBe(false);
    expect(shouldPrompt(PROMPT_AFTER_MS, now - PROMPT_EVERY_MS, now)).toBe(true);
  });
  it("ignora valores inválidos", () => {
    expect(shouldPrompt(Number.NaN, null, now)).toBe(false);
  });
});
