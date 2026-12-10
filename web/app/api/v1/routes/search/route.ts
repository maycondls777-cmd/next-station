import type { NextRequest } from "next/server";
import { getNetwork } from "@/lib/data";
import { getRouteConditions, getStationConnections } from "@/lib/route-data";
import { describePlan, parseRouteSearch } from "@/lib/route-search";
import { planRoutes } from "@/lib/routing";
import { fail, ok, rateLimited, upstreamFailure } from "@/lib/http";
import { LIMITS } from "@/lib/rate-limit";

/** POST { origin, destination, preference? } → até 3 opções de trajeto. */
export async function POST(req: NextRequest) {
  const limited = rateLimited(req, "routes.search", LIMITS.routeSearch);
  if (limited) return limited;
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return fail(415, "unsupported_media_type", "Envie o corpo como application/json.");
  }
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > 2_000) return fail(413, "payload_too_large", "Corpo grande demais.");
  const raw = await req.text();
  if (raw.length > 2_000) return fail(413, "payload_too_large", "Corpo grande demais.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "invalid_request", "JSON inválido.");
  }
  try {
    const [network, walks, conditions] = await Promise.all([getNetwork(), getStationConnections(), getRouteConditions()]);
    const parsed = parseRouteSearch(body, network);
    if (!parsed.ok) return fail(400, "invalid_request", "Parâmetros inválidos.", parsed.errors);
    const plan = planRoutes(network, parsed.value.origin, parsed.value.destination, {
      preference: parsed.value.preference,
      conditions,
      walks,
    });
    return ok(describePlan(plan, parsed.value, network, conditions), { cors: false });
  } catch (e) {
    return upstreamFailure(e);
  }
}
