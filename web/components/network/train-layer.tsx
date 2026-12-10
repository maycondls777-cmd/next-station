"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Point } from "@/lib/network";

// Trens animados sobre as linhas: ILUSTRAÇÃO, não posição real (não há fonte
// pública de posição dos trens). A animação só reflete dados reais em duas
// coisas: some quando a linha está parada ou fora do horário, e fica mais
// lenta com velocidade reduzida. Respeita "reduzir movimento" do sistema.

export interface TrainTrack {
  lineId: number;
  color: string;
  /** Pontos na tela, na ordem das estações. */
  points: Point[];
  stations: number;
  /** 1 = normal; < 1 mais lento; 0 = sem trens. */
  speed: number;
}

const KEY = "nextsampa:trains";
const listeners = new Set<() => void>();

function readPref(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v === "1";
  } catch {
    // sem storage: usa o padrão
  }
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useTrainsEnabled(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => {
        listeners.delete(cb);
        mq.removeEventListener("change", cb);
      };
    },
    readPref,
    () => false,
  );
  const set = (value: boolean) => {
    try {
      localStorage.setItem(KEY, value ? "1" : "0");
    } catch {
      // ignora
    }
    listeners.forEach((l) => l());
  };
  return [on, set];
}

/** Segundos por estação percorrida (só visual). */
const SECONDS_PER_STATION = 2.2;

function trainsFor(track: TrainTrack) {
  if (track.speed <= 0 || track.points.length < 2) return 0;
  return Math.min(4, Math.max(1, Math.round(track.stations / 7)));
}

/** Posição e ângulo a uma fração `u` (0–1) do comprimento da polilinha. */
function along(points: Point[], u: number): { x: number; y: number; a: number } {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  let target = u * total;
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1], points[i]];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    if (target <= len || i === points.length - 1) {
      const t = len ? Math.min(1, target / len) : 0;
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, a: (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI };
    }
    target -= len;
  }
  return { x: points[0].x, y: points[0].y, a: 0 };
}

export function TrainLayer({ tracks, compact }: { tracks: TrainTrack[]; compact?: boolean }) {
  const groupRef = useRef<SVGGElement>(null);
  const tracksRef = useRef(tracks);
  useEffect(() => {
    tracksRef.current = tracks;
  });

  // Um <rect> por trem; o laço move direto no DOM (sem re-render do React).
  const slots = tracks.flatMap((t) => Array.from({ length: trainsFor(t) }, (_, i) => ({ t, i, n: trainsFor(t) })));

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    // Tempo "de linha" acumulado por linha, para a velocidade mudar sem saltos.
    const clock = new Map<number, number>();
    let last = start;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const g = groupRef.current;
      if (g) {
        const byLine = new Map(tracksRef.current.map((t) => [t.lineId, t]));
        for (const el of Array.from(g.children) as SVGElement[]) {
          const t = byLine.get(Number(el.dataset.line));
          if (!t || t.speed <= 0) {
            el.setAttribute("visibility", "hidden");
            continue;
          }
          const c = (clock.get(t.lineId) ?? 0) + (el.dataset.first === "1" ? dt * t.speed : 0);
          if (el.dataset.first === "1") clock.set(t.lineId, c);
          const period = Math.max(8, t.stations * SECONDS_PER_STATION);
          // Vai e volta (onda triangular), trens espalhados pela linha.
          const phase = Number(el.dataset.i) / Number(el.dataset.n);
          const w = ((c / period + phase) % 1) * 2;
          const u = w <= 1 ? w : 2 - w;
          const pos = along(t.points, u);
          el.setAttribute("visibility", "visible");
          el.setAttribute("transform", `translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)}) rotate(${pos.a.toFixed(0)})`);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const w = compact ? 8 : 10;
  const h = compact ? 4 : 5;
  return (
    <g ref={groupRef} aria-hidden="true" pointerEvents="none">
      {slots.map(({ t, i, n }) => (
        <rect
          key={`${t.lineId}-${i}`}
          data-line={t.lineId}
          data-i={i}
          data-n={n}
          data-first={i === 0 ? "1" : "0"}
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={h / 2}
          fill="#ffffff"
          stroke={t.color}
          strokeWidth={1.75}
          visibility="hidden"
        />
      ))}
    </g>
  );
}
