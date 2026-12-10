import { linesWithStatus } from "@/lib/api-views";
import { getCollectorHealth } from "@/lib/data";
import { getStationConnections } from "@/lib/route-data";
import { ok, upstreamFailure } from "@/lib/http";

/** Indicadores da rede, todos contados do cadastro e da leitura atual. */
export async function GET() {
  try {
    const [{ network, lines }, connections, health] = await Promise.all([
      linesWithStatus(),
      getStationConnections(),
      getCollectorHealth(),
    ]);
    const stations = Object.values(network.stations);
    const withStatus = lines.filter((l) => l.status.available && !l.status.stale);
    return ok(
      {
        lines: lines.length,
        stations: stations.length,
        interchangeStations: stations.filter((s) => s.lines.length > 1).length,
        walkingConnections: connections.length,
        linesWithLiveStatus: withStatus.length,
        linesNormal: withStatus.filter((l) => l.status.available && !l.status.disruption).length,
        linesWithIssues: withStatus.filter((l) => l.status.available && l.status.disruption).length,
        lastReadingAt: health.lastOkAt,
      },
      { cache: 30 },
    );
  } catch (e) {
    return upstreamFailure(e);
  }
}
