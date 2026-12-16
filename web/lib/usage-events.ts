/** Eventos aceitos pela rota /api/event (o banco confere a mesma lista). */
export const USAGE_EVENTS = [
  "instalar_toque",
  "instalar_aceito",
  "app_instalado",
  "privacidade_aceita",
  "apoio_aviso",
  "apoio_aberto",
  "pix_copiado",
  "nota_1",
  "nota_2",
  "nota_3",
  "nota_4",
  "nota_5",
] as const;

export type UsageEvent = (typeof USAGE_EVENTS)[number];

export function isUsageEvent(name: unknown): name is UsageEvent {
  return typeof name === "string" && (USAGE_EVENTS as readonly string[]).includes(name);
}
