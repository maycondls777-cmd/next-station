import type { NextRequest } from "next/server";
import { getNetwork } from "@/lib/data";
import { fail, ok, rateLimited, upstreamFailure } from "@/lib/http";
import { LIMITS } from "@/lib/rate-limit";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** GET /api/v1/stations?q=paulista&line=4 */
export async function GET(req: NextRequest) {
  const limited = rateLimited(req, "stations.search", LIMITS.stationSearch);
  if (limited) return limited;
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const lineRaw = req.nextUrl.searchParams.get("line");
  if (q.length > 60) return fail(400, "invalid_request", "Busca longa demais (máx. 60 caracteres).");
  const line = lineRaw === null ? null : /^\d{1,3}$/.test(lineRaw) ? Number(lineRaw) : NaN;
  if (Number.isNaN(line)) return fail(400, "invalid_request", "Parâmetro line inválido.");
  try {
    const network = await getNetwork();
    const needle = fold(q);
    const stations = Object.values(network.stations)
      .filter((s) => (!needle || fold(s.name).includes(needle)) && (line === null || s.lines.includes(line)))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      .map((s) => ({ id: s.id, name: s.name, lat: s.lat, lon: s.lon, lines: s.lines }));
    return ok(stations, { cache: 3600, meta: { count: stations.length } });
  } catch (e) {
    return upstreamFailure(e);
  }
}
