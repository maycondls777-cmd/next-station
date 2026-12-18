/**
 * Mensagem de pesar exibida no topo do site por tempo limitado (48 h).
 * Texto apenas com o que foi publicado (UOL, com informações da
 * ViaMobilidade); sem nome, sem especulação sobre a causa.
 */
export const TRIBUTE = {
  id: "linha9-pinheiros-2026-12-17",
  /** Publicada em 17/12/2026, 22h45 (São Paulo); some 48 h depois. */
  until: Date.parse("2026-12-20T02:00:00Z"),
  title: "Nossos sentimentos",
  text: "Uma passageira de 54 anos morreu após passar mal e cair na via da Linha 9-Esmeralda, na estação Pinheiros. O Nextsampa se solidariza com a família, os amigos e todos que estavam na estação.",
  care: "Se não estiver bem na plataforma, afaste-se da beira e peça ajuda a um funcionário.",
  source: "Fonte: UOL, com informações da ViaMobilidade.",
} as const;

export const TRIBUTE_DISMISS_KEY = "nextsampa:tributo-fechado";

export function tributeActive(now: number, until: number = TRIBUTE.until): boolean {
  return now < until;
}
