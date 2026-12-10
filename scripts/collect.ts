// Roda uma rodada do coletor a partir do Node, fora da Edge Function.
//
//   npm run collect -- --dry-run              lê o site e imprime o que gravaria
//   npm run collect -- --dry-run --file x.html  interpreta um HTML salvo
//   npm run collect                           lê e grava (precisa do .env.local)
//
// Para gravar: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.

import { readFile } from "node:fs/promises";
import { buildPayload, collectOnce, DEFAULT_SOURCES } from "../supabase/functions/_shared/live/collect.ts";
import { supabaseStore } from "../supabase/functions/_shared/live/store.ts";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const fileIndex = args.indexOf("--file");
const file = fileIndex >= 0 ? args[fileIndex + 1] : undefined;

// --file troca só a fonte principal (HTML do "Direto do Metrô") por um arquivo.
const sources = file
  ? [{ ...DEFAULT_SOURCES[0], fetch: async () => ({ httpStatus: 200, body: await readFile(file, "utf8") }) }]
  : DEFAULT_SOURCES;

if (dryRun) {
  const payload = await buildPayload(sources);
  if (!payload.ok) {
    console.error(`Falhou: ${payload.error}`);
    process.exitCode = 1;
  } else {
    console.log(`Fonte: ${payload.source} · atualizado ${payload.source_updated_at ?? "?"}`);
    if (payload.error) console.warn(`Leitura parcial: ${payload.error}`);
    console.table(
      payload.lines.map((l) => ({
        linha: l.line_id,
        nome: l.name,
        status: l.status,
        texto: l.status_text,
        detalhe: l.detail_text,
        fonte_atualizou: l.source_updated_at,
      })),
    );
  }
} else {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (ou use --dry-run).");
    process.exit(1);
  }
  const { payload, result } = await collectOnce({ sources, store: supabaseStore({ url, serviceKey }) });
  console.log(JSON.stringify({ ...result, error: payload.error }, null, 2));
  if (!payload.ok) process.exitCode = 1;
}
