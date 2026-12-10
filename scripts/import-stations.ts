/**
 * Importa estações e traçados.
 *
 *   npm run import:stations                                 # OpenStreetMap (Overpass)
 *   npm run import:stations -- --url <interpreter>          # outro servidor Overpass
 *   npm run import:stations -- --file osm.json              # resposta do Overpass salva
 *   npm run import:stations -- --source wikidata            # Wikidata (CC0)
 *
 * Grava:
 *   supabase/data/<fonte>-network.json                resposta bruta (para conferência)
 *   supabase/migrations/<agora>_stations_data.sql     carga idempotente
 *
 * Confira os avisos e o JSON antes de aplicar a migration em produção.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSeedSql, OSM_CREDIT, OVERPASS_URL, overpassQuery, parseNetwork, type Network, type OverpassResponse } from "./network/osm.ts";
import {
  adjacencyQuery,
  adjacencyStations,
  colorsQuery,
  detailsQuery,
  parseWikidata,
  WIKIDATA_CREDIT,
  WIKIDATA_SPARQL,
  type SparqlResponse,
} from "./network/wikidata.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const USER_AGENT = "next-station-importer/0.1 (https://github.com/maycondls777-cmd/next-station)";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function post(url: string, query: string, accept: string): Promise<string> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept, "user-agent": USER_AGENT },
    body: new URLSearchParams({ [url.includes("wikidata") ? "query" : "data"]: query }),
    signal: AbortSignal.timeout(240_000),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} respondeu ${res.status}`);
  const body = await res.text();
  // Erro do Overpass vem em HTML com status 200 ("runtime error: ...").
  if (!body.trimStart().startsWith("{")) {
    const reason = /<strong[^>]*>Error<\/strong>:\s*([^<]+)/i.exec(body)?.[1]?.trim();
    throw new Error(`${new URL(url).host} não devolveu JSON${reason ? `: ${reason}` : ""}`);
  }
  return body;
}

async function fromOsm(): Promise<{ network: Network; raw: string | null; credit: string }> {
  const file = arg("--file");
  const raw = file ? readFileSync(file, "utf8") : await post(arg("--url") ?? OVERPASS_URL, overpassQuery(), "application/json");
  return { network: parseNetwork(JSON.parse(raw) as OverpassResponse), raw: file ? null : raw, credit: OSM_CREDIT };
}

async function fromWikidata(): Promise<{ network: Network; raw: string; credit: string }> {
  const ask = async (q: string) => JSON.parse(await post(WIKIDATA_SPARQL, q, "application/sparql-results+json")) as SparqlResponse;
  const adjacency = await ask(adjacencyQuery());
  const [details, colors] = await Promise.all([ask(detailsQuery(adjacencyStations(adjacency))), ask(colorsQuery())]);
  return {
    network: parseWikidata(adjacency, details, colors),
    raw: JSON.stringify({ adjacency, details, colors }),
    credit: WIKIDATA_CREDIT,
  };
}

function stamp(d: Date): string {
  return d.toISOString().replace(/\D/g, "").slice(0, 14);
}

const source = arg("--source") ?? "osm";
if (source !== "osm" && source !== "wikidata") throw new Error(`--source deve ser osm ou wikidata, não ${source}`);
const { network, raw, credit } = source === "wikidata" ? await fromWikidata() : await fromOsm();
const now = new Date();

if (raw) {
  const dataDir = join(ROOT, "supabase", "data");
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(join(dataDir, `${source}-network.json`), raw);
}

const migration = join(ROOT, "supabase", "migrations", `${stamp(now)}_stations_data.sql`);
writeFileSync(migration, buildSeedSql(network, now.toISOString(), credit));

for (const line of network.lines) {
  const ref = line.osmRelation ? `  (relation/${line.osmRelation})` : "";
  console.log(`Linha ${String(line.id).padStart(2)} ${line.name.padEnd(10)} ${String(line.stations.length).padStart(3)} estações${ref}`);
}
console.log(`${network.stations.length} estações no total.`);
for (const w of network.warnings) console.warn(`aviso: ${w}`);
console.log(`Migration: ${migration}`);
