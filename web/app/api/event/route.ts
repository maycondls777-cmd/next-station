import { connection } from "next/server";
import { checkLimit, clientIp, LIMITS } from "@/lib/rate-limit";
import { rpc } from "@/lib/supabase";
import { isBot } from "@/lib/usage";
import { isUsageEvent } from "@/lib/usage-events";

// Um evento do site (ex.: toque em "Instalar"). Só soma o total do dia.
export async function POST(request: Request) {
  await connection();
  const done = new Response(null, { status: 204 });
  if (isBot(request.headers.get("user-agent"))) return done;
  if (!checkLimit("event", clientIp(request.headers), LIMITS.pageView).ok) return done;
  let body: { name?: unknown };
  try {
    body = await request.json();
  } catch {
    return done;
  }
  if (!isUsageEvent(body.name)) return done;
  try {
    await rpc("track_event", { p_name: body.name });
  } catch (e) {
    console.error("event", String(e).slice(0, 200));
  }
  return done;
}
