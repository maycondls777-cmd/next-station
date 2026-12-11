// Edge Function: uma rodada do coletor da vertente Live.
//
// Chamada a cada 2 minutos pelo pg_cron (migration *_schedule_collector.sql).
// Não é pública: exige o cabeçalho `x-collector-secret`, conferido contra o
// segredo guardado no Vault (função collector_secret_matches). Por isso o
// verify_jwt está desligado em supabase/config.toml.

import { collectOnce } from "../_shared/live/collect.ts";
import { supabaseRpc, supabaseStore } from "../_shared/live/store.ts";
import { runPush } from "./push.ts";

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`variável de ambiente ausente: ${name}`);
  return value;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("method not allowed", { status: 405 });
  }
  try {
    const target = { url: env("SUPABASE_URL"), serviceKey: env("SUPABASE_SERVICE_ROLE_KEY") };

    const provided = request.headers.get("x-collector-secret") ?? "";
    const allowed = await supabaseRpc(target)<boolean>("collector_secret_matches", { p_secret: provided });
    if (allowed !== true) {
      return new Response("unauthorized", { status: 401 });
    }

    const { payload, result } = await collectOnce({ store: supabaseStore(target) });
    console.log(
      JSON.stringify({
        run_id: result.run_id,
        ok: payload.ok,
        lines: result.lines_seen,
        changes: result.changes,
        error: payload.error,
      }),
    );
    // Alertas por notificação. Uma falha aqui não derruba a coleta.
    let push: unknown = null;
    if (payload.ok) {
      try {
        push = await runPush(supabaseRpc(target));
      } catch (error) {
        console.error("push", String(error));
        push = { error: "falha no envio dos alertas" };
      }
    }
    console.log(JSON.stringify({ push }));
    // 200 mesmo quando a fonte falhou: a falha já foi registrada em
    // collector_runs. 5xx fica para quando nem o registro foi possível.
    return Response.json(result);
  } catch (error) {
    console.error(error);
    return Response.json({ error: String(error) }, { status: 500 });
  }
});
