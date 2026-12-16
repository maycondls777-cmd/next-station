// Quando pedir a avaliação do site: depois de 5 minutos de uso (somando as
// visitas, só com a aba visível) e no máximo uma vez a cada 5 dias.

export const PROMPT_AFTER_MS = 5 * 60_000;
export const PROMPT_EVERY_MS = 5 * 24 * 60 * 60_000;
export const USED_KEY = "nextsampa:uso-ms";
export const LAST_PROMPT_KEY = "nextsampa:avaliacao-em";

export function shouldPrompt(usedMs: number, lastPromptAt: number | null, now: number): boolean {
  if (!(usedMs >= PROMPT_AFTER_MS)) return false;
  if (lastPromptAt === null || !Number.isFinite(lastPromptAt)) return true;
  return now - lastPromptAt >= PROMPT_EVERY_MS;
}

export function readNumber(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export function writeNumber(key: string, value: number) {
  try {
    localStorage.setItem(key, String(Math.round(value)));
  } catch {
    // Sem armazenamento (modo privado): o pedido não aparece de novo nesta aba.
  }
}
