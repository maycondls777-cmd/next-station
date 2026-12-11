import type { NextRequest } from "next/server";
import { busTerminalsAt } from "@/lib/bus-terminals";
import { getNetwork } from "@/lib/data";
import { getStationConnections } from "@/lib/route-data";
import { fail, ok, parseStationId, upstreamFailure } from "@/lib/http";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/v1/stations/[id]">) {
  const id = parseStationId((await ctx.params).id);
  if (id === null) return fail(400, "invalid_request", "Id de estação inválido.");
  try {
    const [network, connections] = await Promise.all([getNetwork(), getStationConnections()]);
    const s = network.stations[id];
    if (!s) return fail(404, "not_found", `Estação "${id}" não encontrada.`);
    const walks = connections
      .filter((c) => c.from === id || c.to === id)
      .map((c) => {
        const other = c.from === id ? c.to : c.from;
        return {
          station: { id: other, name: network.stations[other]?.name ?? other, lines: network.stations[other]?.lines ?? [] },
          type: c.type,
          walkingSeconds: c.seconds,
          isEstimate: c.isEstimate,
          accessible: c.accessible,
        };
      });
    return ok(
      {
        id: s.id,
        name: s.name,
        lat: s.lat,
        lon: s.lon,
        wikidataId: s.wikidataId,
        lines: s.lines.map((lid) => {
          const l = network.lines.find((x) => x.id === lid)!;
          return { id: l.id, name: l.name, color: l.color };
        }),
        // Baldeação na própria estação quando mais de uma linha para aqui.
        interchange: s.lines.length > 1,
        connections: walks,
        // Terminais de ônibus integrados, com a página oficial de cada um.
        busTerminals: busTerminalsAt(s.id),
      },
      { cache: 3600 },
    );
  } catch (e) {
    return upstreamFailure(e);
  }
}
