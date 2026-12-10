import type { LiveLine } from "./network";
import type { CurrentLine } from "./types";

/** Situação ao vivo por linha, no formato que o explorador da rede usa. */
export function liveByLine(lines: CurrentLine[]): Record<number, LiveLine> {
  const out: Record<number, LiveLine> = {};
  for (const l of lines) out[l.line_id] = { status: l.status, isStale: l.is_stale, detail: l.detail_text };
  return out;
}
