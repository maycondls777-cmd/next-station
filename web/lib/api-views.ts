import "server-only";
import { getNetwork } from "./data";
import { getAllCurrentLines, toCondition } from "./route-data";
import type { CurrentLine } from "./types";
import type { NetworkLine } from "./network";

// Formatos públicos da API v1 (estáveis, em inglês nos campos).

export function lineStatusView(c: CurrentLine | undefined) {
  if (!c || c.status === null) {
    return { available: false as const, reason: "Sem fonte de status oficial para esta linha." };
  }
  const cond = toCondition(c);
  return {
    available: true as const,
    status: c.status,
    label: c.status_label,
    text: c.status_text,
    detail: c.detail_text,
    since: c.status_since,
    lastSeenAt: c.last_seen_at,
    stale: c.is_stale,
    disruption: cond.disruption,
    routeUsable: cond.usable,
    routeTimeFactor: cond.factor,
  };
}

export function lineView(l: NetworkLine, current: CurrentLine | undefined) {
  return {
    id: l.id,
    name: l.name,
    color: l.color,
    operator: l.operator,
    mode: l.mode,
    // Só há no cadastro linhas em operação; implantação/projeto não estão
    // cadastradas (ver docs/PLANO.md).
    category: "operation" as const,
    stationCount: l.stations.length,
    status: lineStatusView(current),
  };
}

export async function linesWithStatus() {
  const [network, current] = await Promise.all([getNetwork(), getAllCurrentLines()]);
  const byId = new Map(current.map((c) => [c.line_id, c]));
  return { network, current, byId, lines: network.lines.map((l) => lineView(l, byId.get(l.id))) };
}
