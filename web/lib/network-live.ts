import type { LiveLine } from "./network";
import type { CurrentLine } from "./types";

/** Situação ao vivo por linha, no formato que o explorador da rede usa. */
export function liveByLine(lines: CurrentLine[]): Record<number, LiveLine> {
  const out: Record<number, LiveLine> = {};
  for (const l of lines) out[l.line_id] = { status: l.status, isStale: l.is_stale, detail: l.detail_text };
  return out;
}

/** Situações que contam como problema na linha. */
const PROBLEM = new Set(["reduced_speed", "partial", "paralyzed"]);

export type StationHealth = "problem" | "ok";

/**
 * Cor da estação no mapa: "problem" se alguma linha dela está com problema,
 * "ok" se ao menos uma linha está em operação normal (e nenhuma com problema).
 * Sem leitura recente, encerrada ou especial: null (fica na cor neutra), para
 * não dizer que está funcionando sem saber.
 */
export function stationHealth(lineIds: number[], live: Record<number, LiveLine>): StationHealth | null {
  let ok = false;
  for (const id of lineIds) {
    const l = live[id];
    if (!l || l.isStale || !l.status) continue;
    if (PROBLEM.has(l.status)) return "problem";
    if (l.status === "normal") ok = true;
  }
  return ok ? "ok" : null;
}
