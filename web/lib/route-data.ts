import "server-only";
import { cacheLife } from "next/cache";
import { select } from "./supabase";
import type { CurrentLine } from "./types";
import type { LineCondition, WalkConnection } from "./routing";

// Entradas do motor de rotas que vêm do banco: conexões a pé (cadastro) e a
// condição de cada linha agora (line_status_current).

export interface StationConnection extends WalkConnection {
  type: "pedestrian_tunnel" | "walkway" | "street";
  isEstimate: boolean;
  accessible: boolean | null;
  note: string | null;
}

export async function getStationConnections(): Promise<StationConnection[]> {
  "use cache";
  cacheLife("hours");
  const rows = await select<
    {
      from_station: string;
      to_station: string;
      connection_type: StationConnection["type"];
      walking_seconds: number;
      is_estimate: boolean;
      accessible: boolean | null;
      note: string | null;
    }[]
  >("station_connections?select=from_station,to_station,connection_type,walking_seconds,is_estimate,accessible,note");
  return rows.map((r) => ({
    from: r.from_station,
    to: r.to_station,
    seconds: r.walking_seconds,
    type: r.connection_type,
    isEstimate: r.is_estimate,
    accessible: r.accessible,
    note: r.note,
  }));
}

/** Converte uma linha de line_status_current na condição usada pelo roteamento. */
export function toCondition(line: CurrentLine): LineCondition {
  const unknown = line.is_stale || line.status === null;
  const factor = Number(line.route_time_factor ?? 1);
  return {
    usable: unknown ? true : line.route_usable !== false,
    factor: unknown || !Number.isFinite(factor) || factor <= 0 ? 1 : factor,
    disruption: !unknown && line.is_disruption,
    label: unknown ? null : line.status_label,
    unknown,
    detail: unknown || !line.is_disruption ? null : (line.detail_text ?? null),
  };
}

/** Situação de TODAS as linhas ativas (inclusive as sem fonte de status). */
export async function getAllCurrentLines(): Promise<CurrentLine[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  return select<CurrentLine[]>("line_status_current?select=*&order=line_id");
}

export async function getRouteConditions(): Promise<Record<number, LineCondition>> {
  const lines = await getAllCurrentLines();
  return Object.fromEntries(lines.map((l) => [l.line_id, toCondition(l)]));
}
