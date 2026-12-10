/**
 * Importa estações e traçados do OpenStreetMap.
 *
 *   npm run import:stations                      # busca no Overpass
 *   npm run import:stations -- --file osm.json   # usa uma resposta salva
 *   npm run import:stations -- --url https://overpass.kumi.systems/api/interpreter
 *                                                # outro servidor Overpass
 *
 * Grava:
 *   supabase/data/osm-network.json                   resposta bruta (para conferência)
 *   supabase/migrations/<agora>_stations_data.sql    carga idempotente
 *
 * Confira os avisos e o JSON antes de aplicar a migration em produção.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSeedSql, OVERPASS_URL, overpassQuery, parseNetwork, type OverpassResponse } from "./network/osm.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function fetchOverpass(url: string): Promise<string> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "next-station-importer" },
    body: new URLSearchParams({ data: overpassQuery() }),
    signal: AbortSignal.timeout(240_000),
  });
  if (!res.ok) throw new Error(`Overpass respondeu ${res.status}`);
  const body = await res.text();
  // Erro do Overpass vem em HTML com status 200 ("runtime error: ...").
  if (!body.trimStart().startsWith("{")) {
    const reason = /<strong[^>]*>Error<\/strong>:\s*([^<]+)/i.exec(body)?.[1]?.trim();
    throw new Error(`Overpass não devolveu JSON${reason ? `: ${reason}` : ""}`);
  }
  return body;
}

function stamp(d: Date): string {
  return d.toISOString().replace(/\D/g, "").slice(0, 14);
}

const file = arg("--file");
const raw = file ? readFileSync(file, "utf8") : await fetchOverpass(arg("--url") ?? OVERPASS_URL);
const osm = JSON.parse(raw) as OverpassResponse;
const network = parseNetwork(osm);
const now = new Date();

const dataDir = join(ROOT, "supabase", "data");
mkdirSync(dataDir, { recursive: true });
if (!file) writeFileSync(join(dataDir, "osm-network.json"), raw);

const migration = join(ROOT, "supabase", "migrations", `${stamp(now)}_stations_data.sql`);
writeFileSync(migration, buildSeedSql(network, now.toISOString()));

for (const line of network.lines) {
  console.log(`Linha ${String(line.id).padStart(2)} ${line.name.padEnd(10)} ${String(line.stations.length).padStart(3)} estações  (relation/${line.osmRelation})`);
}
console.log(`${network.stations.length} estações no total.`);
for (const w of network.warnings) console.warn(`aviso: ${w}`);
console.log(`Migration: ${migration}`);
