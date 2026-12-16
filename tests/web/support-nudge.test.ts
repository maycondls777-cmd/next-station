import { afterEach, describe, expect, it } from "vitest";
import { claimSlot, releaseSlot, resetSlot } from "../../web/lib/prompt-slot";
import { NUDGE_AFTER_COPY_MS, NUDGE_EVERY_MS, nudgeDue, parseNudge } from "../../web/lib/support-nudge";
import { USAGE_EVENTS } from "../../web/lib/usage-events";

const now = Date.UTC(2026, 11, 16, 15);

describe("lembrete de apoio", () => {
  it("sem registro (primeiro acesso) não aparece", () => {
    expect(nudgeDue(null, now)).toBe(false);
  });
  it("a cada 48 h depois do último", () => {
    expect(nudgeDue(`visto:${now - NUDGE_EVERY_MS + 1000}`, now)).toBe(false);
    expect(nudgeDue(`visto:${now - NUDGE_EVERY_MS}`, now)).toBe(true);
  });
  it("quem copiou a chave espera 30 dias", () => {
    expect(nudgeDue(`pix:${now - NUDGE_EVERY_MS * 2}`, now)).toBe(false);
    expect(nudgeDue(`pix:${now - NUDGE_AFTER_COPY_MS}`, now)).toBe(true);
  });
  it("ignora valor estranho", () => {
    expect(parseNudge("visto:abc")).toBeNull();
    expect(nudgeDue("<script>", now)).toBe(false);
  });
  it("os eventos novos estão na lista aceita", () => {
    for (const e of ["apoio_aviso", "apoio_aberto", "pix_copiado"]) expect(USAGE_EVENTS).toContain(e);
  });
});

describe("um aviso por vez", () => {
  afterEach(resetSlot);
  it("o segundo espera o primeiro sair", () => {
    expect(claimSlot("avaliacao")).toBe(true);
    expect(claimSlot("apoio")).toBe(false);
    releaseSlot("avaliacao");
    expect(claimSlot("apoio")).toBe(true);
  });
});
