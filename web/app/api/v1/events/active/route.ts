import { linesWithStatus } from "@/lib/api-views";
import { ok, upstreamFailure } from "@/lib/http";

/** Ocorrências em andamento: linhas com falha numa leitura recente (não velha). */
export async function GET() {
  try {
    const { lines, current } = await linesWithStatus();
    const byId = new Map(current.map((c) => [c.line_id, c]));
    const events = lines
      .filter((l) => l.status.available && l.status.disruption)
      .map((l) => {
        const c = byId.get(l.id)!;
        return {
          lineId: l.id,
          lineName: l.name,
          color: l.color,
          status: c.status,
          label: c.status_label,
          text: c.status_text,
          detail: c.detail_text,
          since: c.incident_started_at ?? c.status_since,
          lastSeenAt: c.last_seen_at,
          routeUsable: l.status.available ? l.status.routeUsable : true,
        };
      });
    const covered = lines.filter((l) => l.status.available).map((l) => l.id);
    return ok(events, { cache: 30, meta: { count: events.length, linesWithStatusSource: covered } });
  } catch (e) {
    return upstreamFailure(e);
  }
}
