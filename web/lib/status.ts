import type { LineStatus } from "./types";

// Cada situação tem rótulo, cor e ícone. A cor nunca carrega o significado
// sozinha: aparece sempre com o ícone e o rótulo.
//   good / warning / serious / critical = paleta de status (reservada)
//   neutral = situações que não são falha nem operação normal

export type Tone = "good" | "warning" | "serious" | "critical" | "neutral" | "muted";
export type Icon = "check" | "slow" | "partial" | "stop" | "info" | "moon" | "question";

export const STATUS: Record<LineStatus, { label: string; tone: Tone; icon: Icon }> = {
  normal: { label: "Operação normal", tone: "good", icon: "check" },
  reduced_speed: { label: "Velocidade reduzida", tone: "warning", icon: "slow" },
  partial: { label: "Operação parcial", tone: "serious", icon: "partial" },
  paralyzed: { label: "Paralisada", tone: "critical", icon: "stop" },
  special: { label: "Operação especial", tone: "neutral", icon: "info" },
  closed: { label: "Operação encerrada", tone: "muted", icon: "moon" },
  unavailable: { label: "Sem dados da operadora", tone: "muted", icon: "question" },
  unknown: { label: "Situação não reconhecida", tone: "muted", icon: "question" },
};

/** Ordem da legenda da linha do tempo: do melhor para o pior. */
export const STATUS_ORDER: LineStatus[] = [
  "normal",
  "special",
  "reduced_speed",
  "partial",
  "paralyzed",
  "closed",
  "unavailable",
  "unknown",
];

/** Detalhe que só repete a situação ("Situação Normal") não acrescenta nada. */
export function usefulDetail(detail: string | null, statusText: string | null): string | null {
  if (!detail) return null;
  const d = detail.trim().toLowerCase();
  if (d === statusText?.trim().toLowerCase() || d === "situação normal" || d === "operação normal") return null;
  return detail;
}

/**
 * Início de uma janela de histórico sem tempo anterior ao coletor existir:
 * antes da primeira leitura não há o que mostrar, nem mesmo "sem leitura".
 */
export function clampFrom(from: string, firstRunAt: string | null): string {
  if (!firstRunAt) return from;
  return new Date(firstRunAt).getTime() > new Date(from).getTime() ? firstRunAt : from;
}
