"use client";

import { useMotionValue, useMotionValueEvent, useSpring } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { MetroGeometry } from "@/lib/metro-geometry";
import { pickActiveIndex, type MetroTocItem, type ScrollLock } from "@/lib/metro-toc";

const DEV = process.env.NODE_ENV !== "production";
const SPRING = { stiffness: 140, damping: 24, mass: 0.9 };

/** Avisa uma vez por mensagem, só em desenvolvimento. */
const warned = new Set<string>();
export function devWarn(message: string) {
  if (!DEV || warned.has(message)) return;
  warned.add(message);
  console.warn(`[MetroPathToc] ${message}`);
}

/** Guarda sempre o valor mais recente sem refazer efeitos (ex.: onSelect inline). */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/** O elemento está visível (não está dentro de um display:none, ex.: hidden lg:block)? */
export function isRendered(el: Element | null | undefined) {
  if (!el || !el.isConnected) return false;
  if (typeof (el as HTMLElement).checkVisibility === "function") return (el as HTMLElement).checkVisibility();
  return (el as HTMLElement).offsetParent !== null;
}

export interface StationRow {
  y: number;
  depth: number;
}

/**
 * Mede o centro vertical de cada estação na lista. Remede quando a lista muda
 * de tamanho (quebra de linha, troca de fonte, viewport) e quando as fontes
 * terminam de carregar.
 */
export function useStationLayout(
  listRef: RefObject<HTMLOListElement | null>,
  rowRefs: RefObject<(HTMLLIElement | null)[]>,
  items: readonly MetroTocItem[],
) {
  const [layout, setLayout] = useState<{ rows: StationRow[]; height: number }>({ rows: [], height: 0 });

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    let alive = true;

    const measure = () => {
      if (!alive) return;
      const rows = items.map((it, i) => {
        const el = rowRefs.current[i];
        return { y: el ? el.offsetTop + el.offsetHeight / 2 : Number.NaN, depth: it.depth };
      });
      const height = list.offsetHeight;
      setLayout((prev) =>
        prev.height === height &&
        prev.rows.length === rows.length &&
        prev.rows.every((r, i) => r.y === rows[i].y && r.depth === rows[i].depth)
          ? prev
          : { rows, height },
      );
    };

    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(list);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      alive = false;
      ro?.disconnect();
    };
  }, [listRef, rowRefs, items]);

  // Só desenha quando toda estação tem medida válida e a lista está visível.
  const ready = layout.height > 0 && layout.rows.length === items.length && layout.rows.every((r) => Number.isFinite(r.y));
  return { ...layout, ready };
}

export interface TrainRefs {
  trackRef: RefObject<SVGPathElement | null>;
  traveledRef: RefObject<SVGPathElement | null>;
  trainRef: RefObject<SVGGElement | null>;
  stationsRef: RefObject<(SVGCircleElement | null)[]>;
}

/**
 * Move o trem ao longo da linha. A posição é uma distância animada por mola
 * e aplicada direto no DOM: nenhum re-render por quadro.
 * - Primeira medida, mudança de geometria (resize) ou movimento reduzido:
 *   o trem salta para a estação, sem animar a partir de coordenadas velhas.
 * - Se o navegador não conseguir calcular pontos no caminho (SVG oculto),
 *   o trem vai para o centro da estação mais próxima, sem lançar erro.
 */
export function useTrainMotion(
  geometry: MetroGeometry,
  activeIndex: number,
  reduceMotion: boolean,
  { trackRef, traveledRef, trainRef, stationsRef }: TrainRefs,
) {
  const target = useMotionValue(0);
  const distance = useSpring(target, SPRING);
  const placedFor = useRef<MetroGeometry | null>(null);

  const draw = useCallback(
    (at: number) => {
      const path = trackRef.current;
      const train = trainRef.current;
      if (!path || !train || geometry.total <= 0 || geometry.stations.length === 0) return;
      const l = Math.min(Math.max(Number.isFinite(at) ? at : 0, 0), geometry.total);

      let x: number;
      let y: number;
      let tilt = 0;
      try {
        const p = path.getPointAtLength(l);
        const ahead = path.getPointAtLength(Math.min(l + 2, geometry.total));
        const behind = path.getPointAtLength(Math.max(l - 2, 0));
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error("ponto inválido");
        x = p.x;
        y = p.y;
        // Inclinação leve nas diagonais; na vertical o trem fica de frente.
        tilt = (Math.atan2(ahead.x - behind.x, Math.abs(ahead.y - behind.y) || 1) * 180) / Math.PI;
      } catch {
        let nearest = 0;
        geometry.lengths.forEach((len, i) => {
          if (Math.abs(len - l) < Math.abs(geometry.lengths[nearest] - l)) nearest = i;
        });
        ({ x, y } = geometry.stations[nearest]);
      }

      train.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(tilt * 0.35).toFixed(2)})`);
      traveledRef.current?.setAttribute("stroke-dashoffset", String(geometry.total - l));
      geometry.lengths.forEach((len, i) => {
        stationsRef.current[i]?.setAttribute("data-reached", String(len <= l + 0.5));
      });
    },
    [geometry, trackRef, traveledRef, trainRef, stationsRef],
  );

  useMotionValueEvent(distance, "change", draw);

  useEffect(() => {
    if (geometry.total <= 0 || activeIndex < 0) return;
    const goal = geometry.lengths[Math.min(activeIndex, geometry.lengths.length - 1)] ?? 0;
    if (placedFor.current !== geometry || reduceMotion) {
      target.jump(goal);
      distance.jump(goal);
      placedFor.current = geometry;
      draw(goal);
    } else {
      target.set(goal);
    }
  }, [geometry, activeIndex, reduceMotion, target, distance, draw]);
}

/**
 * Acompanha a rolagem da página e informa a seção ativa.
 * - Não roda enquanto o sumário está oculto (no celular ele fica escondido).
 * - Respeita a trava de rolagem dos cliques.
 * - Seções que não existem na página são ignoradas (e avisadas em dev).
 */
export function useScrollSpy({
  enabled,
  items,
  offset,
  navRef,
  lock,
  onActive,
}: {
  enabled: boolean;
  items: readonly MetroTocItem[];
  offset: number;
  navRef: RefObject<HTMLElement | null>;
  lock: ScrollLock;
  onActive: RefObject<(id: string) => void>;
}) {
  useEffect(() => {
    if (!enabled || items.length === 0) return;
    let frame = 0;
    let idleTimer = 0;
    let alive = true;

    const missing = items.filter((it) => !document.getElementById(it.id)).map((it) => it.id);
    if (missing.length) devWarn(`seções não encontradas na página: ${missing.join(", ")}`);

    const update = () => {
      frame = 0;
      if (!isRendered(navRef.current)) return;
      if (lock.isLocked(performance.now())) return;
      const tops = items.map((it) => {
        const top = document.getElementById(it.id)?.getBoundingClientRect().top;
        return typeof top === "number" && Number.isFinite(top) ? top : null;
      });
      if (tops.every((t) => t === null)) return;
      const doc = document.documentElement;
      const atBottom = window.innerHeight + window.scrollY >= doc.scrollHeight - 2;
      const id = items[pickActiveIndex(tops, offset, atBottom)]?.id;
      if (id) onActive.current(id);
    };
    const schedule = () => {
      if (alive && !frame) frame = requestAnimationFrame(update);
    };
    const onScroll = () => {
      const now = performance.now();
      if (lock.isLocked(now)) {
        lock.touch(now);
        // Confere de novo quando a rolagem parar, mesmo sem "scrollend".
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(schedule, 200);
        return;
      }
      schedule();
    };
    const onEnd = () => {
      lock.release();
      schedule();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", onEnd);
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      alive = false;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", onEnd);
      window.removeEventListener("resize", schedule);
      window.clearTimeout(idleTimer);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled, items, offset, navRef, lock, onActive]);
}
