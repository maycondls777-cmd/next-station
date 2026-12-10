import type { LineStatus } from "./types.ts";

/** Minúsculas, sem acento, espaços colapsados. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// A ordem importa: o primeiro padrão que casar vence, e os mais graves vêm
// antes. Hoje a fonte usa textos curtos ("Paralisada", "Operação Normal")
// que casam com um padrão só; se um dia vier um texto composto, o mais grave
// ganha.
const RULES: ReadonlyArray<readonly [RegExp, LineStatus]> = [
  [/paralisad|interrompid|sem circulacao/, "paralyzed"],
  [/parcial/, "partial"],
  [/velocidade reduzida|maior(es)? interval|tempo de espera/, "reduced_speed"],
  [/indisponive/, "unavailable"],
  [/encerrad|fechad|fora do horario/, "closed"],
  [/diferenciad|transitori|programad|especial|assistid|excepcional/, "special"],
  [/normal/, "normal"],
];

/**
 * Traduz o texto curto da fonte ("Operação Normal", "Velocidade Reduzida"...)
 * para a situação canônica. Texto desconhecido vira `unknown`, nunca erro:
 * o texto original é gravado junto e pode ser reclassificado depois.
 */
export function normalizeStatus(statusText: string): LineStatus {
  const folded = fold(statusText);
  if (!folded) return "unknown";
  for (const [pattern, status] of RULES) {
    if (pattern.test(folded)) return status;
  }
  return "unknown";
}
