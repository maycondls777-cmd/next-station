import type { NextRequest } from "next/server";
import { getNetwork } from "@/lib/data";
import { fail, ok, parseLineId, upstreamFailure } from "@/lib/http";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/v1/lines/[id]/stations">) {
  const id = parseLineId((await ctx.params).id);
  if (id === null) return fail(400, "invalid_request", "Id de linha inválido.");
  try {
    const network = await getNetwork();
    const line = network.lines.find((l) => l.id === id);
    if (!line) return fail(404, "not_found", `Linha ${id} não encontrada.`);
    const stations = line.stations.map((sid, seq) => {
      const s = network.stations[sid];
      return { id: sid, name: s.name, seq, lat: s.lat, lon: s.lon, lines: s.lines };
    });
    return ok(stations, { cache: 3600, meta: { count: stations.length } });
  } catch (e) {
    return upstreamFailure(e);
  }
}
