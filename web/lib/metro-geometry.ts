/**
 * Geometria da linha do MetroPathToc: um traçado diagramático, como nos mapas
 * de metrô. A linha desce na vertical; quando a profundidade muda (estação
 * secundária), ela faz um trecho diagonal com cantos levemente arredondados.
 *
 * Função pura, sem DOM: recebe a posição de cada estação e devolve o `d` do
 * caminho SVG, as coordenadas das estações e a distância de cada uma ao longo
 * da linha (usada para posicionar o trem e preencher a linha percorrida).
 */

export interface MetroStationInput {
  /** Centro vertical da estação, em px, relativo ao topo da lista. */
  y: number;
  /** 0 = linha principal; 1, 2… = ramificações. */
  depth: number;
}

export interface MetroGeometryOptions {
  /** x da linha principal. */
  baseX?: number;
  /** Deslocamento horizontal por nível de profundidade. */
  step?: number;
  /** Raio dos cantos nas mudanças de direção. */
  radius?: number;
}

export interface MetroPoint {
  x: number;
  y: number;
}

export interface MetroGeometry {
  /** Atributo `d` do caminho SVG completo. */
  d: string;
  /** Centro de cada estação, na ordem recebida. */
  stations: MetroPoint[];
  /** Distância de cada estação desde o início da linha. */
  lengths: number[];
  /** Comprimento total da linha. */
  total: number;
}

export const METRO_DEFAULTS = { baseX: 14, step: 14, radius: 3 } as const;

const r2 = (n: number) => Math.round(n * 100) / 100;
const dist = (a: MetroPoint, b: MetroPoint) => Math.hypot(b.x - a.x, b.y - a.y);

/** Comprimento de uma Bézier quadrática, por amostragem (suficiente para cantos de poucos px). */
function quadLength(p0: MetroPoint, c: MetroPoint, p1: MetroPoint, samples = 16) {
  let len = 0;
  let prev = p0;
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const u = 1 - t;
    const pt = {
      x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
      y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
    };
    len += dist(prev, pt);
    prev = pt;
  }
  return len;
}

export function stationX(depth: number, opts: MetroGeometryOptions = {}) {
  const { baseX, step } = { ...METRO_DEFAULTS, ...opts };
  return baseX + Math.max(0, depth) * step;
}

export function buildMetroGeometry(input: MetroStationInput[], opts: MetroGeometryOptions = {}): MetroGeometry {
  const { radius } = { ...METRO_DEFAULTS, ...opts };
  const stations = input.map((s) => ({ x: stationX(s.depth, opts), y: s.y }));
  if (stations.length === 0) return { d: "", stations, lengths: [], total: 0 };

  // Vértices do traçado. Estações ficam sempre em trechos verticais; entre duas
  // estações de profundidades diferentes entra um par de vértices de curva.
  type V = MetroPoint & { station?: number; corner?: boolean };
  const verts: V[] = [{ ...stations[0], station: 0 }];
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1];
    const b = stations[i];
    const dx = Math.abs(b.x - a.x);
    const gap = b.y - a.y;
    if (dx > 0 && gap > 0) {
      // Diagonal de 45° quando cabe; senão, mais inclinada, sem encostar nas estações.
      const h = Math.min(dx, gap * 0.6);
      const mid = (a.y + b.y) / 2;
      verts.push({ x: a.x, y: mid - h / 2, corner: true }, { x: b.x, y: mid + h / 2, corner: true });
    }
    verts.push({ ...b, station: i });
  }

  const lengths = new Array<number>(stations.length).fill(0);
  let d = `M${r2(verts[0].x)} ${r2(verts[0].y)}`;
  let cur: MetroPoint = verts[0];
  let len = 0;

  for (let k = 1; k < verts.length; k++) {
    const v = verts[k];
    const next = verts[k + 1];
    if (v.corner && next) {
      const prev = verts[k - 1];
      const rr = Math.min(radius, dist(prev, v) / 2, dist(v, next) / 2);
      const toPrev = dist(prev, v) || 1;
      const toNext = dist(v, next) || 1;
      const A = {
        x: v.x + ((prev.x - v.x) / toPrev) * rr,
        y: v.y + ((prev.y - v.y) / toPrev) * rr,
      };
      const B = {
        x: v.x + ((next.x - v.x) / toNext) * rr,
        y: v.y + ((next.y - v.y) / toNext) * rr,
      };
      len += dist(cur, A);
      len += quadLength(A, v, B);
      d += ` L${r2(A.x)} ${r2(A.y)} Q${r2(v.x)} ${r2(v.y)} ${r2(B.x)} ${r2(B.y)}`;
      cur = B;
    } else {
      len += dist(cur, v);
      d += ` L${r2(v.x)} ${r2(v.y)}`;
      cur = v;
    }
    if (v.station !== undefined) lengths[v.station] = len;
  }

  return { d, stations, lengths, total: len };
}

/** Índice da estação ativa a partir das posições das seções na tela. */
export function pickActiveIndex(tops: (number | null)[], offset: number, atBottom: boolean) {
  if (atBottom) {
    for (let i = tops.length - 1; i >= 0; i--) if (tops[i] !== null) return i;
  }
  let active = 0;
  tops.forEach((top, i) => {
    if (top !== null && top <= offset) active = i;
  });
  return active;
}
