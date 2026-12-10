import type { NextRequest } from "next/server";
import { lineStatusView } from "@/lib/api-views";
import { getRecentPeriods } from "@/lib/data";
import { getAllCurrentLines } from "@/lib/route-data";
import { fail, ok, parseLineId, upstreamFailure } from "@/lib/http";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/v1/lines/[id]/status">) {
  const id = parseLineId((await ctx.params).id);
  if (id === null) return fail(400, "invalid_request", "Id de linha inválido.");
  try {
    const [current, recent] = await Promise.all([getAllCurrentLines(), getRecentPeriods(24, id)]);
    const line = current.find((c) => c.line_id === id);
    if (!line) return fail(404, "not_found", `Linha ${id} não encontrada.`);
    return ok(
      {
        lineId: id,
        current: lineStatusView(line),
        last24h: recent.periods.map((p) => ({
          status: p.status,
          text: p.status_text,
          detail: p.detail_text,
          startedAt: p.started_at,
          endedAt: p.ended_at,
          lastSeenAt: p.last_seen_at,
        })),
      },
      { cache: 30 },
    );
  } catch (e) {
    return upstreamFailure(e);
  }
}
