// Motor de rotas da NextSampa: grafo da rede + caminho mínimo (Dijkstra).
//
// Funções puras, sem dependências: rodam no servidor (API /api/v1/routes) e
// nos testes. Os tipos de entrada são os mesmos formatos de lib/network.ts.
//
// Nós são pares (estação, linha): "estar na estação X dentro da linha L".
//   ride      X@L -> Y@L     estações vizinhas da linha L
//   transfer  X@L -> X@M     baldeação dentro da mesma estação
//   walk      X@L -> Y@M     conexão a pé entre estações diferentes
//
// Tempos são ESTIMATIVAS: não há tabela oficial de tempo entre estações. A
// viagem sai da distância real entre as estações (coordenadas do cadastro),
// com fator de traçado e a velocidade comercial típica de cada modo. A
// situação ao vivo entra pelo contrato de line_status_current:
// route_usable = false tira a linha do grafo; route_time_factor multiplica o
// tempo de viagem nela.

export interface RouteLine {
  id: number;
  name: string;
  color: string;
  mode: string | null;
  stations: string[];
}

export interface RouteStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export interface RouteNetwork {
  lines: RouteLine[];
  stations: Record<string, RouteStation>;
}

/** Conexão a pé entre duas estações diferentes (cadastro station_connections). */
export interface WalkConnection {
  from: string;
  to: string;
  seconds: number;
}

/** Situação de uma linha para o roteamento (line_status_current). */
export interface LineCondition {
  usable: boolean;
  factor: number;
  /** Há falha em andamento (velocidade reduzida, parcial, paralisada). */
  disruption: boolean;
  /** Rótulo da situação, para mostrar no resultado. */
  label: string | null;
  /** Leitura velha ou inexistente: sem informação oficial. */
  unknown: boolean;
  /** Texto oficial da ocorrência (ex.: trecho interrompido), se houver. */
  detail?: string | null;
}

export type RoutePreference = "fastest" | "fewer_transfers" | "avoid_issues";

export const ROUTE_PREFERENCES: Record<RoutePreference, string> = {
  fastest: "Mais rápida",
  fewer_transfers: "Menos baldeações",
  avoid_issues: "Evita linhas com ocorrência",
};

/** Velocidade comercial típica (com paradas), em km/h. */
const SPEED_KMH: Record<string, number> = { metro: 33, commuter_rail: 42, monorail: 30 };
const DEFAULT_SPEED_KMH = 33;
/** O trilho não é reta entre estações. */
const TRACK_FACTOR = 1.15;
/** Baldeação na mesma estação: caminhada + espera do próximo trem. */
export const TRANSFER_SECONDS = 5 * 60;
/** Espera depois de uma conexão a pé, somada à caminhada. */
const WALK_WAIT_SECONDS = 3 * 60;
/** Peso extra por baldeação na preferência "menos baldeações". */
const FEWER_TRANSFERS_PENALTY = 15 * 60;
/** Multiplicador de custo para linha com ocorrência em "evitar ocorrências". */
const AVOID_FACTOR = 4;

export function distanceMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Tempo estimado entre duas estações vizinhas de uma linha, em segundos. */
export function rideSeconds(a: RouteStation, b: RouteStation, mode: string | null): number {
  const kmh = (mode && SPEED_KMH[mode]) || DEFAULT_SPEED_KMH;
  return Math.max(60, (distanceMeters(a, b) * TRACK_FACTOR) / ((kmh * 1000) / 3600));
}

type EdgeKind = "ride" | "transfer" | "walk";

interface Edge {
  to: string;
  kind: EdgeKind;
  line: number;
  /** Tempo estimado real (sem penalidades de preferência). */
  seconds: number;
}

export interface RouteGraph {
  nodes: Map<string, Edge[]>;
  /** Nós de cada estação (um por linha que para nela). */
  byStation: Map<string, string[]>;
}

const node = (station: string, line: number) => `${station}@${line}`;
const stationOf = (n: string) => n.slice(0, n.lastIndexOf("@"));
const lineOf = (n: string) => Number(n.slice(n.lastIndexOf("@") + 1));

/** Monta o grafo. Linhas sem condição de uso ficam de fora. */
export function buildGraph(
  network: RouteNetwork,
  walks: WalkConnection[] = [],
  conditions: Record<number, LineCondition> = {},
): RouteGraph {
  const nodes = new Map<string, Edge[]>();
  const byStation = new Map<string, string[]>();
  const add = (from: string, edge: Edge) => {
    if (!nodes.has(from)) nodes.set(from, []);
    nodes.get(from)!.push(edge);
  };
  const touch = (station: string, line: number) => {
    const n = node(station, line);
    if (!nodes.has(n)) nodes.set(n, []);
    const list = byStation.get(station) ?? [];
    if (!list.includes(n)) byStation.set(station, [...list, n]);
    return n;
  };

  for (const line of network.lines) {
    if (conditions[line.id] && !conditions[line.id].usable) continue;
    const factor = conditions[line.id]?.factor ?? 1;
    for (let i = 1; i < line.stations.length; i++) {
      const a = network.stations[line.stations[i - 1]];
      const b = network.stations[line.stations[i]];
      if (!a || !b) continue;
      const seconds = rideSeconds(a, b, line.mode) * factor;
      const na = touch(a.id, line.id);
      const nb = touch(b.id, line.id);
      add(na, { to: nb, kind: "ride", line: line.id, seconds });
      add(nb, { to: na, kind: "ride", line: line.id, seconds });
    }
  }

  // Baldeações dentro da mesma estação.
  for (const list of byStation.values()) {
    for (const from of list) {
      for (const to of list) {
        if (from !== to) add(from, { to, kind: "transfer", line: lineOf(to), seconds: TRANSFER_SECONDS });
      }
    }
  }

  // Conexões a pé entre estações diferentes (nos dois sentidos).
  for (const w of walks) {
    for (const [x, y] of [
      [w.from, w.to],
      [w.to, w.from],
    ]) {
      for (const from of byStation.get(x) ?? []) {
        for (const to of byStation.get(y) ?? []) {
          add(from, { to, kind: "walk", line: lineOf(to), seconds: w.seconds + WALK_WAIT_SECONDS });
        }
      }
    }
  }

  return { nodes, byStation };
}

export interface RouteLeg {
  lineId: number;
  /** Estações percorridas na linha, da entrada à saída. */
  stations: string[];
  seconds: number;
}

export interface RouteChange {
  /** Estação onde se desce. */
  at: string;
  /** Estação onde se embarca (diferente de `at` numa conexão a pé). */
  to: string;
  fromLine: number;
  toLine: number;
  kind: "transfer" | "walk";
  seconds: number;
  /** Quantos trechos de trem vieram antes desta troca (ordem do trajeto). */
  afterLeg: number;
}

export interface RouteResult {
  origin: string;
  destination: string;
  legs: RouteLeg[];
  changes: RouteChange[];
  /** Tempo total estimado, em segundos. */
  seconds: number;
  /** Linhas usadas, na ordem. */
  lines: number[];
  /** Trocas de trem (embarques além do primeiro). */
  transfers: number;
  /** Tempo a pé em conexões entre estações diferentes, em segundos. */
  walkSeconds: number;
}

interface CostOptions {
  preference: RoutePreference;
  conditions: Record<number, LineCondition>;
  /** Multiplicador extra por linha (para buscar alternativas diferentes). */
  linePenalty?: Map<number, number>;
}

function edgeCost(edge: Edge, opts: CostOptions): number {
  let cost = edge.seconds;
  if (edge.kind === "ride") {
    const cond = opts.conditions[edge.line];
    if (opts.preference === "avoid_issues" && cond?.disruption) cost *= AVOID_FACTOR;
    cost *= opts.linePenalty?.get(edge.line) ?? 1;
  } else if (opts.preference === "fewer_transfers") {
    cost += FEWER_TRANSFERS_PENALTY;
  }
  return cost;
}

/** Fila de prioridade mínima (heap binário). */
class MinHeap {
  private items: { key: string; cost: number }[] = [];
  get size() {
    return this.items.length;
  }
  push(key: string, cost: number) {
    const a = this.items;
    a.push({ key, cost });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].cost <= a[i].cost) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].cost < a[m].cost) m = l;
        if (r < a.length && a[r].cost < a[m].cost) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

/** Caminho mínimo de uma estação a outra; null se não houver. */
export function shortestRoute(
  graph: RouteGraph,
  origin: string,
  destination: string,
  opts: CostOptions,
): RouteResult | null {
  const starts = graph.byStation.get(origin);
  const goals = new Set(graph.byStation.get(destination) ?? []);
  if (!starts || goals.size === 0 || origin === destination) return null;

  const dist = new Map<string, number>();
  const prev = new Map<string, { from: string; edge: Edge }>();
  const heap = new MinHeap();
  for (const s of starts) {
    dist.set(s, 0);
    heap.push(s, 0);
  }

  let reached: string | null = null;
  while (heap.size > 0) {
    const { key, cost } = heap.pop();
    if (cost > (dist.get(key) ?? Infinity)) continue;
    if (goals.has(key)) {
      reached = key;
      break;
    }
    for (const edge of graph.nodes.get(key) ?? []) {
      // Não começa nem termina com baldeação: embarca direto na linha certa.
      if (edge.kind === "transfer" && (stationOf(key) === origin || goals.has(edge.to))) continue;
      const next = cost + edgeCost(edge, opts);
      if (next < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, next);
        prev.set(edge.to, { from: key, edge });
        heap.push(edge.to, next);
      }
    }
  }
  if (!reached) return null;

  const steps: { from: string; edge: Edge }[] = [];
  for (let at = reached; prev.has(at); at = prev.get(at)!.from) steps.unshift(prev.get(at)!);
  return toResult(origin, destination, steps);
}

function toResult(origin: string, destination: string, steps: { from: string; edge: Edge }[]): RouteResult {
  const legs: RouteLeg[] = [];
  const changes: RouteChange[] = [];
  let current: RouteLeg | null = null;
  for (const { from, edge } of steps) {
    if (edge.kind === "ride") {
      if (!current || current.lineId !== edge.line) {
        current = { lineId: edge.line, stations: [stationOf(from)], seconds: 0 };
        legs.push(current);
      }
      current.stations.push(stationOf(edge.to));
      current.seconds += edge.seconds;
    } else {
      changes.push({
        at: stationOf(from),
        to: stationOf(edge.to),
        // Conexão a pé logo na saída: ainda não houve linha.
        fromLine: legs.length > 0 ? lineOf(from) : 0,
        toLine: edge.line,
        kind: edge.kind,
        seconds: edge.seconds,
        afterLeg: legs.length,
      });
      current = null;
    }
  }
  const seconds = legs.reduce((s, l) => s + l.seconds, 0) + changes.reduce((s, c) => s + c.seconds, 0);
  return {
    origin,
    destination,
    legs,
    changes,
    seconds,
    lines: legs.map((l) => l.lineId),
    transfers: Math.max(0, legs.length - 1),
    walkSeconds: changes.filter((c) => c.kind === "walk").reduce((s, c) => s + c.seconds, 0),
  };
}

export interface PlannedRoute extends RouteResult {
  /** Por que esta opção aparece: "Mais rápida", "Menos baldeações"... */
  labels: string[];
  /** Linhas do trajeto com ocorrência em andamento. */
  affectedLines: number[];
  /** Linhas do trajeto sem situação oficial disponível. */
  unknownLines: number[];
}

export interface RoutePlan {
  routes: PlannedRoute[];
  /** Linhas fora do grafo por estarem sem condição de uso (ex.: paralisadas). */
  excludedLines: number[];
}

/** Duas opções com a mesma sequência de linhas não são alternativas de verdade. */
const signature = (r: RouteResult) => r.lines.join(">") || `a pé:${r.origin}>${r.destination}`;

/**
 * Até três alternativas úteis: a da preferência pedida, a mais rápida, a com
 * menos baldeações e, se alguma usar linha com ocorrência, uma que a evite.
 * Opções iguais são fundidas (com os rótulos somados); nada é inventado: se
 * não há caminho, a lista vem vazia.
 */
export function planRoutes(
  network: RouteNetwork,
  origin: string,
  destination: string,
  {
    preference = "fastest",
    conditions = {},
    walks = [],
  }: { preference?: RoutePreference; conditions?: Record<number, LineCondition>; walks?: WalkConnection[] } = {},
): RoutePlan {
  const graph = buildGraph(network, walks, conditions);
  const excludedLines = network.lines.filter((l) => conditions[l.id] && !conditions[l.id].usable).map((l) => l.id);

  const found: PlannedRoute[] = [];
  const addRoute = (r: RouteResult | null, label: string) => {
    if (!r) return;
    const affectedLines = r.lines.filter((id, i, all) => conditions[id]?.disruption && all.indexOf(id) === i);
    // Uma opção que ainda passa por linha com ocorrência não "evita" nada:
    // sem esse rótulo (e sem entrar como opção nova só por ele).
    if (label === ROUTE_PREFERENCES.avoid_issues && affectedLines.length > 0) {
      return;
    }
    const existing = found.find((f) => signature(f) === signature(r));
    if (existing) {
      // "Alternativa" que repete uma opção não acrescenta nada.
      if (label !== "Alternativa" && !existing.labels.includes(label)) existing.labels.push(label);
      return;
    }
    found.push({
      ...r,
      labels: [label],
      affectedLines,
      unknownLines: r.lines.filter((id, i, all) => (!conditions[id] || conditions[id].unknown) && all.indexOf(id) === i),
    });
  };

  const order: RoutePreference[] = [preference, ...(["fastest", "fewer_transfers"] as RoutePreference[]).filter((p) => p !== preference)];
  for (const p of order) addRoute(shortestRoute(graph, origin, destination, { preference: p, conditions }), ROUTE_PREFERENCES[p]);

  if (found.some((r) => r.affectedLines.length > 0) && !order.includes("avoid_issues")) {
    addRoute(shortestRoute(graph, origin, destination, { preference: "avoid_issues", conditions }), ROUTE_PREFERENCES.avoid_issues);
  }

  // Ainda com espaço: uma alternativa por outras linhas, se for razoável
  // (até 40% mais demorada que a melhor).
  if (found.length > 0 && found.length < 3) {
    const best = found[0];
    const linePenalty = new Map(best.lines.map((id) => [id, 1.8]));
    const alt = shortestRoute(graph, origin, destination, { preference: "fastest", conditions, linePenalty });
    if (alt && alt.seconds <= best.seconds * 1.4) addRoute(alt, "Alternativa");
  }

  return { routes: found.slice(0, 3), excludedLines };
}
