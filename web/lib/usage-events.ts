/** Eventos aceitos pela rota /api/event (o banco confere a mesma lista). */
export const USAGE_EVENTS = ["instalar_toque", "instalar_aceito", "app_instalado", "privacidade_aceita"] as const;

export function isUsageEvent(name: unknown): name is (typeof USAGE_EVENTS)[number] {
  return typeof name === "string" && (USAGE_EVENTS as readonly string[]).includes(name);
}
