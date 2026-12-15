"use client";

import { LocateFixed, Maximize2, Minus, Plus, TrainFront } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { useNow } from "@/components/line-hours";
import { isInterchange, type Layout, type LiveLine, type Network, type Point } from "@/lib/network";
import { stationHealth } from "@/lib/network-live";
import { openAt } from "@/lib/operating-hours";
import type { LineStatus } from "@/lib/types";
import { Basemap, BASEMAP_CREDIT, basemapPaths } from "./basemap";
import { LineLegend } from "./line-legend";
import { TrainLayer, useTrainsEnabled, type TrainTrack } from "./train-layer";

/** Enquadramentos pedidos de fora (busca, lista de linhas, rodapé). */
export interface MapHandle {
  focusStation: (id: string) => void;
  /** Enquadra um conjunto de estações (ex.: o trajeto planejado). */
  focusStations: (ids: string[]) => void;
  focusLine: (id: number) => void;
  reset: () => void;
}

interface View {
  k: number;
  x: number;
  y: number;
}

const PAD = 36;
const MIN_K = 0.8;
const MAX_K = 14;
const HIT_RADIUS = 14;
// Tema escuro. O contorno claro sob cada linha garante que as cores oficiais
// mais escuras (1-Azul, 12-Safira) continuem visíveis sobre o fundo.
const INK = "#eaf1ff";
const BG = "#060d22";
const CASING = "rgb(214 226 255 / 0.32)";
const FOCUS = "#4d8dff";
/** Estações pela situação oficial das linhas (as linhas mantêm a cor oficial). */
const HEALTH_FILL = { ok: "#2fd06a", problem: "#ff5c5f" } as const;

/** Trajeto em destaque: trechos de trem (linha + estações) e trechos a pé. */
export interface MapRoute {
  origin: string | null;
  destination: string | null;
  rides: { lineId: number; stations: string[] }[];
  walks: [string, string][];
}

/** Régua: comprimento "redondo" que ocupe ~60–140 px. */
function scaleBar(metersPerPx: number) {
  for (const exp of [1, 2, 3, 4, 5]) {
    for (const m of [1, 2, 5]) {
      const meters = m * 10 ** exp;
      const px = meters / metersPerPx;
      if (px >= 60) return { px, label: meters >= 1000 ? `${meters / 1000} km` : `${meters} m` };
    }
  }
  return null;
}

/** Velocidade da animação por situação oficial (0 = sem trens). */
const TRAIN_SPEED: Record<LineStatus, number> = {
  normal: 1,
  special: 0.8,
  partial: 0.6,
  reduced_speed: 0.45,
  paralyzed: 0,
  closed: 0,
  unavailable: 0,
  unknown: 1,
};

const clampK = (k: number) => Math.min(MAX_K, Math.max(MIN_K, k));

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function NetworkMap({
  network,
  layout,
  selectedId,
  activeLines,
  onSelect,
  initialFocus,
  ref,
  compact = false,
  route = null,
  live = {},
}: {
  network: Network;
  layout: Layout;
  selectedId: string | null;
  /** Vazio = todas as linhas em destaque. */
  activeLines: ReadonlySet<number>;
  onSelect: (id: string | null) => void;
  /** Estação para enquadrar assim que o mapa tiver tamanho. */
  initialFocus?: string | null;
  ref?: Ref<MapHandle>;
  compact?: boolean;
  route?: MapRoute | null;
  /** Situação oficial por linha (para a animação dos trens). */
  live?: Record<number, LiveLine>;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Espelhos para os handlers nativos e animações (atualizados após o render).
  const sizeRef = useRef(size);
  const viewRef = useRef(view);
  useEffect(() => {
    sizeRef.current = size;
    viewRef.current = view;
  });

  const baseFor = useCallback(
    (s: { w: number; h: number }) => Math.min((s.w - 2 * PAD) / layout.width, (s.h - 2 * PAD) / layout.height),
    [layout.width, layout.height],
  );

  // Tamanho do mapa; na primeira medida, enquadra a estação inicial.
  const initialRef = useRef(initialFocus);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) return;
      const next = { w: width, h: height };
      setSize(next);
      const first = initialRef.current && layout.points[initialRef.current];
      if (first) {
        initialRef.current = null;
        const k = compact ? 2.6 : 3.2;
        const b = baseFor(next);
        setView({ k, x: -first.x * b * k, y: -first.y * b * k });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [baseFor, compact, layout.points]);

  const base = size ? baseFor(size) : 1;
  const baseRef = useRef(base);
  useEffect(() => {
    baseRef.current = base;
  });

  // ---- animação de enquadramento -------------------------------------------
  const animRef = useRef<number | null>(null);
  const animateTo = useCallback((target: View) => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    const from = viewRef.current;
    if (prefersReducedMotion()) {
      setView(target);
      return;
    }
    const start = performance.now();
    const duration = 380;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const e = 1 - (1 - t) ** 3;
      // zoom interpolado em escala log, para não "pular"
      const k = Math.exp(Math.log(from.k) + (Math.log(target.k) - Math.log(from.k)) * e);
      setView({ k, x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e });
      animRef.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    animRef.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
  }, []);

  const centerOn = useCallback(
    (p: Point, k: number): View => ({ k, x: -p.x * baseRef.current * k, y: -p.y * baseRef.current * k }),
    [],
  );

  const fitPoints = useCallback(
    (pts: Point[]): View => {
      const s = sizeRef.current;
      if (!s || pts.length === 0) return { k: 1, x: 0, y: 0 };
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const b = baseRef.current;
      const w = Math.max((maxX - minX) * b, 1);
      const h = Math.max((maxY - minY) * b, 1);
      const k = Math.min(8, Math.max(1, Math.min((s.w - 2 * PAD) / w, (s.h - 2 * PAD) / h)));
      return centerOn({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, k);
    },
    [centerOn],
  );

  const focusStation = useCallback(
    (id: string) => {
      const p = layout.points[id];
      if (p) animateTo(centerOn(p, Math.max(viewRef.current.k, compact ? 2.6 : 3.2)));
    },
    [animateTo, centerOn, compact, layout.points],
  );

  useImperativeHandle(
    ref,
    () => ({
      focusStation,
      focusStations: (ids: string[]) => animateTo(fitPoints(ids.map((s) => layout.points[s]).filter(Boolean))),
      focusLine: (id: number) => {
        const line = network.lines.find((l) => l.id === id);
        if (line) animateTo(fitPoints(line.stations.map((s) => layout.points[s]).filter(Boolean)));
      },
      reset: () => animateTo({ k: 1, x: 0, y: 0 }),
    }),
    [animateTo, fitPoints, focusStation, layout.points, network.lines],
  );

  // ---- zoom --------------------------------------------------------------
  const zoomAt = useCallback((factor: number, sx: number, sy: number) => {
    const s = sizeRef.current;
    if (!s) return;
    setView((v) => {
      const k = clampK(v.k * factor);
      const f = k / v.k;
      const ox = sx - s.w / 2;
      const oy = sy - s.h / 2;
      return { k, x: ox - (ox - v.x) * f, y: oy - (oy - v.y) * f };
    });
  }, []);

  const zoomCenter = (factor: number) => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    if (size) zoomAt(factor, size.w / 2, size.h / 2);
  };

  // Roda do mouse / pinça do trackpad: precisa de listener não passivo.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (animRef.current) cancelAnimationFrame(animRef.current);
      const rect = svg.getBoundingClientRect();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - rect.left, e.clientY - rect.top);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [zoomAt, size === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- posições na tela -------------------------------------------------
  const screen = useMemo(() => {
    const out: Record<string, Point> = {};
    if (!size) return out;
    const sc = base * view.k;
    for (const [id, p] of Object.entries(layout.points)) {
      out[id] = { x: size.w / 2 + view.x + p.x * sc, y: size.h / 2 + view.y + p.y * sc };
    }
    return out;
  }, [layout.points, size, base, view]);

  const nearestStation = (sx: number, sy: number): string | null => {
    let best: string | null = null;
    let bestD = HIT_RADIUS;
    for (const [id, p] of Object.entries(screen)) {
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  };

  // ---- arraste e pinça (mouse e toque, com Pointer Events) ---------------
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef({ moved: 0, pinch: 0 });

  const localPoint = (e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (animRef.current) cancelAnimationFrame(animRef.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, localPoint(e));
    if (pointers.current.size === 1) gesture.current = { moved: 0, pinch: 0 };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = Math.hypot(a.x - b.x, a.y - b.y);
      gesture.current.moved = Infinity; // pinça nunca vira clique
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = localPoint(e);
    const prev = pointers.current.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === "mouse") setHovered(nearestStation(p.x, p.y));
      return;
    }
    if (pointers.current.size === 1) {
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      gesture.current.moved += Math.abs(dx) + Math.abs(dy);
      if (gesture.current.moved > 4) {
        setDragging(true);
        setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
      }
      pointers.current.set(e.pointerId, p);
      return;
    }
    pointers.current.set(e.pointerId, p);
    const [a, b] = [...pointers.current.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (gesture.current.pinch > 0) zoomAt(dist / gesture.current.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
    gesture.current.pinch = dist;
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasTap = pointers.current.size === 1 && gesture.current.moved <= 4;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setDragging(false);
    if (wasTap) {
      const p = localPoint(e);
      const hit = nearestStation(p.x, p.y);
      if (hit) onSelect(hit);
    }
  };

  const onPointerCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setDragging(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 80;
    const pan = (dx: number, dy: number) => setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    switch (e.key) {
      case "ArrowLeft": pan(step, 0); break;
      case "ArrowRight": pan(-step, 0); break;
      case "ArrowUp": pan(0, step); break;
      case "ArrowDown": pan(0, -step); break;
      case "+": case "=": zoomCenter(1.4); break;
      case "-": case "_": zoomCenter(1 / 1.4); break;
      case "0": animateTo({ k: 1, x: 0, y: 0 }); break;
      case "Escape": onSelect(null); break;
      default: return;
    }
    e.preventDefault();
  };

  // ---- desenho ----------------------------------------------------------
  const lineWidth = compact ? 3.5 : 4.5;
  const gap = lineWidth + 1;
  const segByKey = useMemo(() => new Map(layout.segments.map((s) => [`${s.a}|${s.b}`, s])), [layout.segments]);
  const hasRoute = !!route && route.rides.length + route.walks.length > 0;
  const highlight = (lineId: number) => !hasRoute && (activeLines.size === 0 || activeLines.has(lineId));
  const routeStations = useMemo(
    () => new Set(route ? [...route.rides.flatMap((r) => r.stations), ...route.walks.flat()] : []),
    [route],
  );

  const linePaths = useMemo(() => {
    if (!size) return [];
    return network.lines.map((line) => {
      let d = "";
      const pts: Point[] = [];
      for (let i = 1; i < line.stations.length; i++) {
        const [a, b] = [line.stations[i - 1], line.stations[i]].sort();
        const seg = segByKey.get(`${a}|${b}`);
        const pa = screen[a];
        const pb = screen[b];
        if (!seg || !pa || !pb) continue;
        const len = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
        const nx = -(pb.y - pa.y) / len;
        const ny = (pb.x - pa.x) / len;
        const o = (seg.lines.indexOf(line.id) - (seg.lines.length - 1) / 2) * gap;
        d += `M${(pa.x + nx * o).toFixed(1)} ${(pa.y + ny * o).toFixed(1)}L${(pb.x + nx * o).toFixed(1)} ${(pb.y + ny * o).toFixed(1)}`;
        // Na ordem de viagem (a/b estão em ordem alfabética, não de percurso).
        const ends = [{ x: pa.x + nx * o, y: pa.y + ny * o }, { x: pb.x + nx * o, y: pb.y + ny * o }];
        pts.push(...(a === line.stations[i - 1] ? ends : ends.reverse()));
      }
      return { line, d, pts };
    });
  }, [network.lines, segByKey, screen, gap, size]);

  const routePaths = useMemo(() => {
    if (!size || !route) return { rides: [], walks: [] };
    const pts = (ids: string[]) =>
      ids
        .map((id) => screen[id])
        .filter(Boolean)
        .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join("");
    return {
      rides: route.rides.map((r, i) => ({
        key: `${r.lineId}-${i}`,
        color: network.lines.find((l) => l.id === r.lineId)?.color ?? INK,
        d: pts(r.stations),
      })),
      walks: route.walks.map(([a, b], i) => ({ key: `w${i}`, d: pts([a, b]) })),
    };
  }, [route, screen, size, network.lines]);

  const stations = Object.values(network.stations);
  const termini = useMemo(() => new Set(network.lines.flatMap((l) => [l.stations[0], l.stations[l.stations.length - 1]])), [network.lines]);

  const labels = useMemo(() => {
    if (!size) return [];
    const k = view.k;
    const showAll = k >= (compact ? 3 : 2.4);
    const showMajor = k >= 1;
    const ranked = stations
      .map((s) => {
        const p = screen[s.id];
        let priority = 9;
        if (s.id === selectedId || s.id === route?.origin || s.id === route?.destination) priority = 0;
        else if (s.id === hovered) priority = 1;
        else if (hasRoute) priority = routeStations.has(s.id) && (isInterchange(s) || showAll) ? 3 : 9;
        else if (activeLines.size && !s.lines.some(highlight)) priority = 9;
        else if (isInterchange(s) && showMajor) priority = 2;
        else if (termini.has(s.id) && showMajor && (!compact || k >= 1.4)) priority = 3;
        else if (showAll) priority = 4;
        return { s, p, priority };
      })
      .filter((x) => x.priority < 9 && x.p && x.p.x > -100 && x.p.x < size.w + 100 && x.p.y > -40 && x.p.y < size.h + 40)
      .sort((a, b) => a.priority - b.priority);

    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const hits = (r: { x: number; y: number; w: number; h: number }) =>
      placed.some((q) => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y);
    const out: Array<{ id: string; name: string; x: number; y: number; anchor: "start" | "end"; strong: boolean }> = [];
    for (const { s, p, priority } of ranked) {
      const strong = priority <= 1;
      const w = s.name.length * (strong ? 6.9 : 6.2) + 4;
      const h = 14;
      const offset = isInterchange(s) ? 10 : 8;
      const right = { x: p.x + offset, y: p.y - h / 2, w, h };
      const left = { x: p.x - offset - w, y: p.y - h / 2, w, h };
      const box = !hits(right) ? right : !hits(left) ? left : strong ? right : null;
      if (!box) continue;
      placed.push(box);
      out.push({
        id: s.id,
        name: s.name,
        x: box === left ? p.x - offset : p.x + offset,
        y: p.y + 4,
        anchor: box === left ? "end" : "start",
        strong,
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, view.k, selectedId, hovered, activeLines, termini, size, compact, route, routeStations]);

  // Trens animados (ilustração): somem com a linha parada ou fechada.
  const [trainsOn, setTrainsOn] = useTrainsEnabled();
  const now = useNow();
  const tracks: TrainTrack[] = linePaths.map(({ line, pts }) => {
    const st = live[line.id];
    let speed = st && !st.isStale && st.status ? TRAIN_SPEED[st.status] : 1;
    if (now && openAt(line.id, now).state === "closed") speed = 0;
    if (!highlight(line.id)) speed = 0;
    return { lineId: line.id, color: line.color, points: pts, stations: line.stations, speed };
  });

  const basemap = useMemo(() => basemapPaths(layout.project), [layout]);

  const ordered = [...linePaths].sort((a, b) => Number(highlight(a.line.id)) - Number(highlight(b.line.id)));
  const selected = selectedId ? screen[selectedId] : null;
  const small = view.k < 1.6;

  return (
    <div
      ref={wrapRef}
      className="map-canvas relative h-full w-full overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-brand-2 focus-visible:ring-inset"
      tabIndex={0}
      onKeyDown={onKeyDown}
      role="application"
      aria-roledescription="mapa"
      aria-label="Diagrama da rede metropolitana. Arraste ou use as setas para mover, role ou use + e − para aproximar, Esc limpa a seleção."
    >
      {!size && (
        <div className="absolute inset-0 grid place-items-center text-sm text-ink-2" aria-busy="true">
          Carregando mapa…
        </div>
      )}
      <svg
        ref={svgRef}
        width={size?.w ?? 0}
        height={size?.h ?? 0}
        className={`block touch-none select-none ${dragging ? "cursor-grabbing" : hovered ? "cursor-pointer" : "cursor-grab"}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={() => setHovered(null)}
        aria-hidden="true"
      >
        {size && (
          <>
            <Basemap
              paths={basemap}
              ink={INK}
              transform={`translate(${size.w / 2 + view.x} ${size.h / 2 + view.y}) scale(${base * view.k})`}
            />
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {ordered.map(({ line, d }) => (
                <path
                  key={`c${line.id}`}
                  d={d}
                  stroke={CASING}
                  strokeWidth={lineWidth + 2.5}
                  opacity={highlight(line.id) ? 1 : 0.2}
                />
              ))}
              {ordered.map(({ line, d }) => (
                <path
                  key={line.id}
                  d={d}
                  stroke={line.color}
                  strokeWidth={lineWidth}
                  opacity={highlight(line.id) ? 1 : 0.18}
                  className="transition-opacity duration-200"
                />
              ))}
            </g>

            {hasRoute && (
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                {routePaths.rides.map((r) => (
                  <path key={`rc${r.key}`} d={r.d} stroke={INK} strokeWidth={lineWidth + 5} />
                ))}
                {routePaths.rides.map((r) => (
                  <path key={r.key} d={r.d} stroke={r.color} strokeWidth={lineWidth + 2} />
                ))}
                {routePaths.walks.map((w) => (
                  <path key={w.key} d={w.d} stroke={INK} strokeWidth={2.5} strokeDasharray="2 5" />
                ))}
              </g>
            )}

            {selected && (
              <circle
                cx={selected.x}
                cy={selected.y}
                r={14}
                fill={FOCUS}
                fillOpacity={0.18}
                stroke={FOCUS}
                strokeWidth={2}
              />
            )}

            <g>
              {stations.map((s) => {
                const p = screen[s.id];
                if (!p) return null;
                const dim = hasRoute ? !routeStations.has(s.id) : activeLines.size > 0 && !s.lines.some(highlight);
                const interchange = isInterchange(s);
                const isSel = s.id === selectedId;
                const isHover = s.id === hovered;
                const r = interchange ? (small ? 4 : 5.5) : small ? 2.2 : 3.2;
                const health = isSel ? null : stationHealth(s.lines, live);
                return (
                  <circle
                    key={s.id}
                    cx={p.x}
                    cy={p.y}
                    r={isSel || isHover ? r + 1.5 : health && !interchange ? r + 0.6 : r}
                    fill={health ? HEALTH_FILL[health] : interchange || isSel ? "#ffffff" : BG}
                    stroke={health ? BG : interchange || isSel ? BG : "#ffffff"}
                    strokeWidth={interchange ? 2 : 1.25}
                    opacity={dim ? 0.15 : 1}
                  />
                );
              })}
            </g>

            {trainsOn && now && <TrainLayer tracks={tracks} />}

            {[route?.origin, route?.destination].map((id, i) => {
              const p = id ? screen[id] : null;
              if (!p) return null;
              return (
                <g key={i === 0 ? "origin" : "destination"}>
                  <circle cx={p.x} cy={p.y} r={9} fill={i === 0 ? BG : FOCUS} stroke={i === 0 ? FOCUS : INK} strokeWidth={3} />
                  <text x={p.x} y={p.y + 3.5} textAnchor="middle" fontSize={9} fontWeight={700} fill={i === 0 ? INK : BG}>
                    {i === 0 ? "A" : "B"}
                  </text>
                </g>
              );
            })}

            <g className="font-sans" fontSize={11} fill={INK}>
              {labels.map((l) => (
                <text
                  key={l.id}
                  x={l.x}
                  y={l.y}
                  textAnchor={l.anchor}
                  fontWeight={l.strong ? 600 : 450}
                  fontSize={l.strong ? 12 : 11}
                  stroke={BG}
                  strokeWidth={4}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {l.name}
                </text>
              ))}
            </g>
          </>
        )}
      </svg>

      {/* controles */}
      <div className="absolute right-3 top-3 flex flex-col items-center gap-2">
        <div className="flex flex-col overflow-hidden rounded-xl border border-rule bg-surface-1/70 shadow-lg backdrop-blur-md backdrop-saturate-150">
          <MapButton label="Aproximar" onClick={() => zoomCenter(1.5)}>
            <Plus className="size-4" />
          </MapButton>
          <MapButton label="Afastar" onClick={() => zoomCenter(1 / 1.5)} divider>
            <Minus className="size-4" />
          </MapButton>
          <MapButton
            label={trainsOn ? "Parar a animação dos trens" : "Animar os trens (ilustração)"}
            onClick={() => setTrainsOn(!trainsOn)}
            pressed={trainsOn}
            divider
          >
            <TrainFront className={`size-4 ${trainsOn ? "text-brand-2" : ""}`} />
          </MapButton>
          <MapButton label="Ver a rede inteira" onClick={() => animateTo({ k: 1, x: 0, y: 0 })} divider>
            <Maximize2 className="size-4" />
          </MapButton>
          <MapButton
            label="Centralizar a estação selecionada"
            onClick={() => selectedId && focusStation(selectedId)}
            disabled={!selectedId}
            divider
          >
            <LocateFixed className="size-4" />
          </MapButton>
        </div>
        <div
          className="grid size-9 place-items-center rounded-full border border-rule bg-surface-1/95 text-[10px] font-semibold text-ink-2"
          title="Norte para cima"
          aria-label="Norte para cima"
        >
          <span className="leading-none">
            <span className="block text-center text-[8px]">▲</span>N
          </span>
        </div>
      </div>

      <div className={`pointer-events-none absolute bottom-3 text-right text-[10px] font-medium text-ink-2 ${compact ? "right-3" : "right-16"}`} aria-hidden="true">
        {layout.metersPerUnit && size && (() => {
          const bar = scaleBar(layout.metersPerUnit / (base * view.k));
          return bar ? (
            <div className="mb-1 ml-auto" style={{ width: bar.px }}>
              <div className="h-1.5 border-x border-b border-ink-2" />
              <span className="mt-0.5 block">{bar.label}</span>
            </div>
          ) : null;
        })()}
        <span className="block text-[9px] font-normal opacity-70">{BASEMAP_CREDIT}</span>
      </div>

      <LineLegend compact={compact} trains={trainsOn} health={Object.keys(live).length > 0} />
    </div>
  );
}

function MapButton({
  label,
  onClick,
  children,
  disabled,
  divider,
  pressed,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  divider?: boolean;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      title={label}
      aria-label={label}
      className={`grid size-10 place-items-center text-ink transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent ${
        divider ? "border-t border-rule" : ""
      }`}
    >
      {children}
    </button>
  );
}
