/**
 * Gera o fundo do mapa: limites dos municípios em volta da rede, da malha
 * municipal do IBGE (dados públicos). Simplifica e arredonda para caber no
 * bundle do navegador.
 *
 *   node scripts/build-basemap.ts                  # baixa do IBGE
 *   node scripts/build-basemap.ts --file sp.json   # GeoJSON já baixado
 *
 * Grava web/lib/basemap.json. Rode de novo só se a malha do IBGE mudar.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const IBGE_URL =
  "https://servicodados.ibge.gov.br/api/v3/malhas/estados/35?formato=application/vnd.geo%2Bjson&qualidade=intermediaria&intrarregiao=municipio";
export const IBGE_CREDIT = "Limites municipais: IBGE, Malha Municipal";

/** Caixa que contém todas as estações da rede (Jundiaí a Rio Grande da Serra, Amador Bueno a Estudantes), com folga. */
const BBOX = { south: -23.85, north: -23.1, west: -47.05, east: -46.05 };
const CAPITAL = "3550308"; // São Paulo
/** Tolerância da simplificação, em graus (~0,0006° ≈ 60 m). */
const TOLERANCE = 0.0006;

type Ring = [number, number][];
interface Feature {
  properties: { codarea: string };
  geometry: { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
}

function bboxOf(rings: Ring[]) {
  let [w, e, s, n] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const r of rings) for (const [lon, lat] of r) [w, e, s, n] = [Math.min(w, lon), Math.max(e, lon), Math.min(s, lat), Math.max(n, lat)];
  return { w, e, s, n };
}

/** Anel fechado: o primeiro ponto repete no fim, então divide no ponto mais distante. */
export function simplifyRing(ring: Ring, tolerance: number): Ring {
  const [x0, y0] = ring[0];
  let far = 0;
  ring.forEach(([x, y], i) => {
    if (Math.hypot(x - x0, y - y0) > Math.hypot(ring[far][0] - x0, ring[far][1] - y0)) far = i;
  });
  if (far === 0) return ring;
  return [...simplify(ring.slice(0, far + 1), tolerance).slice(0, -1), ...simplify(ring.slice(far), tolerance)];
}

/** Douglas–Peucker (polilinha aberta). */
export function simplify(points: Ring, tolerance: number): Ring {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const len = Math.hypot(bx - ax, by - ay) || 1e-12;
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > worst) [worst, at] = [d, i];
    }
    if (worst > tolerance) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

async function main() {
  const fileArg = process.argv.indexOf("--file");
  const raw =
    fileArg > 0
      ? readFileSync(process.argv[fileArg + 1], "utf8")
      : await fetch(IBGE_URL).then((r) => {
          if (!r.ok) throw new Error(`IBGE respondeu ${r.status}`);
          return r.text();
        });
  const features = (JSON.parse(raw) as { features: Feature[] }).features;

  const municipalities = [];
  for (const f of features) {
    const polygons = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    const outer = polygons.map((p) => p[0]);
    const b = bboxOf(outer);
    if (b.e < BBOX.west || b.w > BBOX.east || b.n < BBOX.south || b.s > BBOX.north) continue;
    const rings = outer
      .map((r) => simplifyRing(r, TOLERANCE).map(([lon, lat]) => [Number(lon.toFixed(4)), Number(lat.toFixed(4))] as [number, number]))
      .filter((r) => r.length >= 4);
    municipalities.push({ code: f.properties.codarea, capital: f.properties.codarea === CAPITAL, rings });
  }

  const out = { credit: IBGE_CREDIT, source: IBGE_URL, municipalities };
  const target = join(dirname(fileURLToPath(import.meta.url)), "..", "web", "lib", "basemap.json");
  writeFileSync(target, JSON.stringify(out));
  const points = municipalities.reduce((n, m) => n + m.rings.reduce((k, r) => k + r.length, 0), 0);
  console.log(`${municipalities.length} municípios, ${points} pontos → ${target}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
