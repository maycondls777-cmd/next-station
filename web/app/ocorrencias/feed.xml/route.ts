import { connection } from "next/server";
import { getCollectorHealth, getIncidentsSince, getNetwork, getPeriodsForFeed } from "@/lib/data";
import { buildIncidentFeed } from "@/lib/incident-feed";
import { buildIncidentRss } from "@/lib/incident-rss";
import { SITE_URL } from "@/lib/site";

export async function GET() {
  await connection();
  try {
    const [incidents, network, health] = await Promise.all([getIncidentsSince(30), getNetwork(), getCollectorHealth()]);
    const oldest = incidents.at(-1)?.started_at;
    const periods = oldest ? await getPeriodsForFeed([...new Set(incidents.map((i) => i.line_id))], oldest) : [];
    const days = buildIncidentFeed(incidents, periods, health.checkedAt);
    const lineNames = Object.fromEntries(network.lines.map((l) => [l.id, l.name]));
    const xml = buildIncidentRss({ days, siteUrl: SITE_URL, lineNames, builtAt: health.checkedAt });
    return new Response(xml, {
      headers: {
        "content-type": "application/rss+xml; charset=utf-8",
        "cache-control": "public, max-age=60, stale-while-revalidate=120",
      },
    });
  } catch (e) {
    console.error("feed de ocorrências", e);
    return new Response("Feed indisponível no momento.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}
