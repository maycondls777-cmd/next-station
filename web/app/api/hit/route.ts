import { connection } from "next/server";
import { checkLimit, clientIp, LIMITS } from "@/lib/rate-limit";
import { rpc } from "@/lib/supabase";
import { isBot, normalizePath, referrerHost } from "@/lib/usage";

// Uma página vista. Sem cookies: o banco guarda só totais por dia e um hash
// diário (sal sorteado e apagado no dia seguinte) para contar visitantes.
// Sempre 204, para não revelar nada a quem chama.
export async function POST(request: Request) {
  await connection();
  const done = new Response(null, { status: 204 });
  const ua = request.headers.get("user-agent");
  if (isBot(ua)) return done;
  const ip = clientIp(request.headers);
  if (!checkLimit("hit", ip, LIMITS.pageView).ok) return done;

  let body: { path?: unknown; ref?: unknown };
  try {
    body = await request.json();
  } catch {
    return done;
  }
  const path = normalizePath(body.path);
  if (!path) return done;
  const host = new URL(request.url).hostname;
  try {
    await rpc("track_pageview", {
      p_path: path,
      p_ip: ip,
      p_user_agent: ua,
      p_referrer_host: referrerHost(body.ref, host),
    });
  } catch (e) {
    console.error("hit", String(e).slice(0, 200));
  }
  return done;
}
