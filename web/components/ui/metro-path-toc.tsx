"use client";

import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring } from "framer-motion";
import { TrainFront } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { buildMetroGeometry, METRO_DEFAULTS, pickActiveIndex, stationX, type MetroGeometry } from "@/lib/metro-geometry";
import { cn } from "@/lib/utils";

export interface MetroPathTocItem {
  /** id do elemento de destino na página (sem #). */
  id: string;
  label: string;
  /** 0 = linha principal; 1 ou 2 = estação de ramificação. */
  depth?: number;
}

export type MetroSelectSource = "click" | "keyboard" | "scroll";

export interface MetroPathTocProps {
  items: MetroPathTocItem[];
  /** Estação ativa controlada. */
  activeId?: string;
  /** Estação inicial quando não controlado. */
  defaultActiveId?: string;
  onSelect?: (id: string, source: MetroSelectSource) => void;
  title?: string;
  showHeader?: boolean;
  /** Contador "02 / 08". */
  showProgress?: boolean;
  /** Fundo sutil atrás da estação ativa. */
  showActiveHighlight?: boolean;
  /** Preenche o trecho já percorrido com a cor da linha. */
  showMetroLineHighlight?: boolean;
  /** Acompanha a rolagem da página e move o trem sozinho. */
  enableScrollSpy?: boolean;
  /** Distância do topo da janela usada pelo scroll spy (px). */
  scrollOffset?: number;
  /** Cor da linha; padrão: azul da marca. */
  lineColor?: string;
  /** "auto" herda o tema do contêiner. */
  theme?: "auto" | "light" | "dark";
  className?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const TRAIN_W = 18;
const TRAIN_H = 22;
const SPRING = { stiffness: 140, damping: 24, mass: 0.9 };

/** Trem de metrô em vista frontal: corpo, para-brisa, faixa da linha, faróis e truque. */
function MetroTrain() {
  return (
    <g transform={`translate(${-TRAIN_W / 2} ${-TRAIN_H / 2})`}>
      <rect x="4" y="19.2" width="10" height="2.3" rx="1" className="fill-[var(--metro-train-dark)]" />
      <rect x="1.5" y="0.5" width="15" height="19" rx="4.2" className="fill-[var(--metro-train)]" />
      <rect x="6" y="1.9" width="6" height="1.3" rx="0.6" className="fill-[var(--metro-glass)]" opacity="0.7" />
      <rect x="3.6" y="4.2" width="10.8" height="6.4" rx="1.6" className="fill-[var(--metro-glass)]" />
      <rect x="1.5" y="12" width="15" height="1.7" className="fill-[var(--metro-line)]" />
      <circle cx="4.9" cy="16.2" r="1.15" fill="#ffd76a" />
      <circle cx="13.1" cy="16.2" r="1.15" fill="#ffd76a" />
      <rect x="7.6" y="15.5" width="2.8" height="1.4" rx="0.5" className="fill-[var(--metro-train-dark)]" />
    </g>
  );
}

interface MetroSvgLayerProps {
  geometry: MetroGeometry;
  width: number;
  height: number;
  activeIndex: number;
  hoverIndex: number | null;
  showMetroLineHighlight: boolean;
  trackRef: React.RefObject<SVGPathElement | null>;
  traveledRef: React.RefObject<SVGPathElement | null>;
  trainGroupRef: React.RefObject<SVGGElement | null>;
  trainCutoutRef: React.RefObject<SVGRectElement | null>;
  stationRefs: React.RefObject<(SVGCircleElement | null)[]>;
}

function MetroSvgLayer({
  geometry,
  width,
  height,
  activeIndex,
  hoverIndex,
  showMetroLineHighlight,
  trackRef,
  traveledRef,
  trainGroupRef,
  trainCutoutRef,
  stationRefs,
}: MetroSvgLayerProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute left-0 top-0 overflow-visible"
      width={width}
      height={height}
    >
      {/* Linha futura: traçado neutro. */}
      <path
        ref={trackRef}
        d={geometry.d}
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-rule-strong"
      />
      {/* Trecho percorrido: preenchido pela posição do trem. */}
      {showMetroLineHighlight && (
        <path
          ref={traveledRef}
          d={geometry.d}
          fill="none"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-[var(--metro-line)]"
          strokeDasharray={`${geometry.total} ${geometry.total}`}
          strokeDashoffset={geometry.total}
        />
      )}
      {geometry.stations.map((p, i) => (
        <circle
          key={i}
          ref={(el) => {
            stationRefs.current[i] = el;
          }}
          cx={p.x}
          cy={p.y}
          r={i === activeIndex ? 6 : 4.5}
          strokeWidth={2.5}
          data-reached="false"
          className={cn(
            "fill-[var(--metro-bg)] stroke-rule-strong transition-[fill,stroke] duration-200 motion-reduce:transition-none",
            "data-[reached=true]:fill-[var(--metro-line)] data-[reached=true]:stroke-[var(--metro-line)]",
            hoverIndex === i && "stroke-[var(--metro-line)]",
          )}
        />
      ))}
      <g ref={trainGroupRef} style={{ willChange: "transform" }}>
        <rect
          ref={trainCutoutRef}
          x={-TRAIN_W / 2 - 2.5}
          y={-TRAIN_H / 2 - 2}
          width={TRAIN_W + 5}
          height={TRAIN_H + 4}
          rx={6}
          className="fill-[var(--metro-bg)]"
        />
        <MetroTrain />
      </g>
    </svg>
  );
}

export function MetroPathToc({
  items,
  activeId,
  defaultActiveId,
  onSelect,
  title = "Nesta página",
  showHeader = true,
  showProgress = true,
  showActiveHighlight = true,
  showMetroLineHighlight = true,
  enableScrollSpy = true,
  scrollOffset = 120,
  lineColor = "var(--brand)",
  theme = "auto",
  className,
}: MetroPathTocProps) {
  const uid = useId();
  const reduceMotion = useReducedMotion();
  const controlled = activeId !== undefined;
  const [innerId, setInnerId] = useState(defaultActiveId ?? items[0]?.id);
  const currentId = controlled ? activeId : innerId;
  const activeIndex = Math.max(
    0,
    items.findIndex((it) => it.id === currentId),
  );
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // Medidas das estações (centro de cada linha da lista).
  const listRef = useRef<HTMLOListElement>(null);
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [rows, setRows] = useState<{ y: number; depth: number }[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const next = items.map((it, i) => {
        const el = rowRefs.current[i];
        return {
          y: el ? el.offsetTop + el.offsetHeight / 2 : 0,
          depth: it.depth ?? 0,
        };
      });
      setRows((prev) =>
        prev.length === next.length && prev.every((r, i) => r.y === next[i].y && r.depth === next[i].depth) ? prev : next,
      );
      setSize((s) => (s.w === list.offsetWidth && s.h === list.offsetHeight ? s : { w: list.offsetWidth, h: list.offsetHeight }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [items]);

  const geometry = useMemo(() => buildMetroGeometry(rows), [rows]);

  // Trem: a posição é uma distância ao longo da linha, animada por mola, e
  // aplicada direto no DOM (sem re-render a cada quadro).
  const trackRef = useRef<SVGPathElement>(null);
  const traveledRef = useRef<SVGPathElement>(null);
  const trainGroupRef = useRef<SVGGElement>(null);
  const trainCutoutRef = useRef<SVGRectElement>(null);
  const stationRefs = useRef<(SVGCircleElement | null)[]>([]);
  const target = useMotionValue(0);
  const distance = useSpring(target, SPRING);
  const placed = useRef(false);

  const draw = useCallback(
    (at: number) => {
      const path = trackRef.current;
      const train = trainGroupRef.current;
      if (!path || !train || geometry.total === 0) return;
      const l = Math.min(Math.max(at, 0), geometry.total);
      const p = path.getPointAtLength(l);
      // Inclinação leve nos trechos diagonais; na vertical o trem fica de frente.
      const ahead = path.getPointAtLength(Math.min(l + 2, geometry.total));
      const behind = path.getPointAtLength(Math.max(l - 2, 0));
      const tilt = (Math.atan2(ahead.x - behind.x, Math.abs(ahead.y - behind.y) || 1) * 180) / Math.PI;
      train.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${(tilt * 0.35).toFixed(2)})`);
      traveledRef.current?.setAttribute("stroke-dashoffset", String(geometry.total - l));
      geometry.lengths.forEach((len, i) => {
        stationRefs.current[i]?.setAttribute("data-reached", String(len <= l + 0.5));
      });
    },
    [geometry],
  );

  useMotionValueEvent(distance, "change", draw);

  useEffect(() => {
    if (geometry.total === 0) return;
    const goal = geometry.lengths[activeIndex] ?? 0;
    if (!placed.current || reduceMotion) {
      // Primeira medida (ou movimento reduzido): o trem já aparece na estação.
      target.jump(goal);
      distance.jump(goal);
      placed.current = true;
      draw(goal);
    } else {
      target.set(goal);
    }
  }, [geometry, activeIndex, reduceMotion, target, distance, draw]);

  // Seleção e rolagem.
  const currentIdRef = useRef(currentId);
  useEffect(() => {
    currentIdRef.current = currentId;
  }, [currentId]);

  const scrollLock = useRef(0);
  const select = useCallback(
    (id: string, source: MetroSelectSource) => {
      if (!controlled) setInnerId(id);
      onSelect?.(id, source);
    },
    [controlled, onSelect],
  );

  const go = (id: string, source: MetroSelectSource, at: number) => {
    select(id, source);
    const el = document.getElementById(id);
    if (!el) return;
    // Enquanto a rolagem suave acontece, o scroll spy não muda a estação.
    scrollLock.current = at + 900;
    el.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
    history.replaceState(null, "", `#${id}`);
  };

  useEffect(() => {
    if (!enableScrollSpy) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (performance.now() < scrollLock.current) return;
      const tops = items.map((it) => document.getElementById(it.id)?.getBoundingClientRect().top ?? null);
      const doc = document.documentElement;
      const atBottom = window.innerHeight + window.scrollY >= doc.scrollHeight - 2;
      const next = items[pickActiveIndex(tops, scrollOffset, atBottom)]?.id;
      if (next && next !== currentIdRef.current) select(next, "scroll");
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onEnd = () => {
      scrollLock.current = 0;
      onScroll();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", onEnd);
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", onEnd);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enableScrollSpy, items, scrollOffset, select]);

  // Setas, Home e End movem o foco entre as estações.
  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    const i = linkRefs.current.findIndex((el) => el === document.activeElement);
    if (i < 0) return;
    let to = -1;
    if (e.key === "ArrowDown") to = Math.min(i + 1, items.length - 1);
    else if (e.key === "ArrowUp") to = Math.max(i - 1, 0);
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = items.length - 1;
    if (to < 0) return;
    e.preventDefault();
    linkRefs.current[to]?.focus();
  };

  const maxDepth = Math.max(0, ...items.map((it) => it.depth ?? 0));
  const svgWidth = stationX(maxDepth) + TRAIN_W;

  return (
    <nav
      aria-label={title}
      className={cn(
        theme === "light" && "theme-light rounded-2xl border border-rule bg-surface p-4",
        theme === "dark" && "theme-dark rounded-2xl border border-rule bg-surface p-4",
        className,
      )}
      style={
        {
          "--metro-line": lineColor,
          "--metro-bg": theme === "auto" ? "var(--canvas, var(--surface))" : "var(--surface)",
          "--metro-train": "var(--strong)",
          "--metro-train-dark": "color-mix(in srgb, var(--strong) 70%, var(--ink-2))",
          "--metro-glass": "var(--surface-2)",
        } as React.CSSProperties
      }
    >
      {showHeader && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">
            <TrainFront className="size-4 text-[var(--metro-line)]" aria-hidden="true" />
            {title}
          </p>
          {showProgress && items.length > 0 && (
            <p className="font-mono text-xs tabular-nums text-ink-2">
              <span aria-hidden="true">
                <span className="font-semibold text-strong">{pad(activeIndex + 1)}</span> / {pad(items.length)}
              </span>
              <span className="sr-only">
                Estação {activeIndex + 1} de {items.length}
              </span>
            </p>
          )}
        </div>
      )}

      <div className="relative">
        {rows.length === items.length && size.h > 0 && (
          <MetroSvgLayer
            geometry={geometry}
            width={svgWidth}
            height={size.h}
            activeIndex={activeIndex}
            hoverIndex={hoverIndex}
            showMetroLineHighlight={showMetroLineHighlight}
            trackRef={trackRef}
            traveledRef={traveledRef}
            trainGroupRef={trainGroupRef}
            trainCutoutRef={trainCutoutRef}
            stationRefs={stationRefs}
          />
        )}
        <ol ref={listRef} onKeyDown={onKeyDown} className="relative space-y-0.5">
          {items.map((it, i) => {
            const active = i === activeIndex;
            const visited = i < activeIndex;
            const indent = stationX(it.depth ?? 0) + METRO_DEFAULTS.step + 6;
            return (
              <li
                key={it.id}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
              >
                <a
                  ref={(el) => {
                    linkRefs.current[i] = el;
                  }}
                  href={`#${it.id}`}
                  aria-current={active ? "location" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    go(it.id, e.detail === 0 ? "keyboard" : "click", e.timeStamp);
                  }}
                  onMouseEnter={() => setHoverIndex(i)}
                  onMouseLeave={() => setHoverIndex(null)}
                  onFocus={() => setHoverIndex(i)}
                  onBlur={() => setHoverIndex(null)}
                  style={{ paddingLeft: indent }}
                  className={cn(
                    "relative block rounded-lg py-2 pr-3 text-sm leading-snug transition-colors duration-150 motion-reduce:transition-none",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2",
                    (it.depth ?? 0) > 0 && "text-[13px]",
                    active ? "font-semibold text-strong" : visited ? "text-ink hover:text-strong" : "text-ink-2 hover:text-strong",
                  )}
                >
                  {showActiveHighlight && active && (
                    <motion.span
                      layoutId={`${uid}-metro-active`}
                      aria-hidden="true"
                      className="absolute inset-y-0 right-0 -z-0 rounded-lg bg-[color-mix(in_srgb,var(--metro-line)_9%,transparent)]"
                      style={{ left: indent - 8 }}
                      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34 }}
                    />
                  )}
                  <span className="relative">{it.label}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
