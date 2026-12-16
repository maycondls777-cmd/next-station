// Quando lembrar do apoio: no máximo a cada 48 h, nunca no primeiro acesso
// (as boas-vindas já pedem) e só depois de 1 minuto de uso na visita.
// Quem copiou a chave Pix fica 30 dias sem o lembrete.

export const NUDGE_KEY = "nextsampa:apoio-em";
export const NUDGE_EVERY_MS = 48 * 60 * 60_000;
export const NUDGE_AFTER_COPY_MS = 30 * 24 * 60 * 60_000;
export const NUDGE_DELAY_MS = 60_000;

/** Valor guardado: "visto:<ms>" (lembrete mostrado) ou "pix:<ms>" (copiou a chave). */
export function parseNudge(raw: string | null): { kind: "visto" | "pix"; at: number } | null {
  const m = raw?.match(/^(visto|pix):(\d{1,15})$/);
  return m ? { kind: m[1] as "visto" | "pix", at: Number(m[2]) } : null;
}

export function nudgeDue(raw: string | null, now: number): boolean {
  const last = parseNudge(raw);
  if (!last) return false;
  const wait = last.kind === "pix" ? NUDGE_AFTER_COPY_MS : NUDGE_EVERY_MS;
  return now - last.at >= wait;
}
