// Edge Function: uma rodada do coletor da vertente Live.
//
// Chamada a cada 2 minutos pelo pg_cron (migration *_schedule_collector.sql).
// Não é pública: exige o cabeçalho `x-collector-secret` igual ao segredo
// COLLECTOR_SECRET da função. Por isso o verify_jwt está desligado em
// supabase/config.toml.

import { collectOnce } from "../_shared/live/collect.ts";
import { supabaseStore } from "../_shared/live/store.ts";

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`variável de ambiente ausente: ${name}`);
  return value;
}

/** Comparação em tempo constante, para não vazar o segredo por tempo de resposta. */
function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) {
    diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  }
  return diff === 0;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("method not allowed", { status: 405 });
  }
  const provided = request.headers.get("x-collector-secret") ?? "";
  if (!safeEqual(provided, env("COLLECTOR_SECRET"))) {
    return new Response("unauthorized", { status: 401 });
  }

  try {
    const { payload, result } = await collectOnce({
      store: supabaseStore({
        url: env("SUPABASE_URL"),
        serviceKey: env("SUPABASE_SERVICE_ROLE_KEY"),
      }),
    });
    console.log(
      JSON.stringify({
        run_id: result.run_id,
        ok: payload.ok,
        lines: result.lines_seen,
        changes: result.changes,
        error: payload.error,
      }),
    );
    // 200 mesmo quando a fonte falhou: a falha já foi registrada em
    // collector_runs. 5xx fica para quando nem o registro foi possível.
    return Response.json(result);
  } catch (error) {
    console.error(error);
    return Response.json({ error: String(error) }, { status: 500 });
  }
});
