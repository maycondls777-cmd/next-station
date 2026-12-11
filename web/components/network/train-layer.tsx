"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Point } from "@/lib/network";
import { DISPATCH_MS, dispatchOrder, pickNext, STAGGER_MS, TRAINS, tripMs } from "@/lib/train-schedule";

// Trem animado sobre as linhas: ILUSTRAÇÃO, não posição real (não há fonte
// pública de posição dos trens). Três trens circulam ao mesmo tempo: cada um
// sai a cada 45 s (defasados em 15 s) e percorre a linha de ponta a ponta;
// a linha escolhida nunca tem trem nem cruza uma linha que já tenha. Só reflete dados reais
// em duas coisas: linha parada ou fora do horário não recebe trem, e com
// velocidade reduzida ele anda mais devagar. Respeita "reduzir movimento".

export interface TrainTrack {
  lineId: number;
  color: string;
  /** Pontos na tela, na ordem das estações. */
  points: Point[];
  stations: string[];
  /** 1 = normal; < 1 mais lento; 0 = sem trem. */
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

function useIsSmallScreen() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(max-width: 640px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(max-width: 640px)").matches,
    () => false,
  );
}

/** Escreve o atributo só quando muda: evita recalcular o SVG à toa. */
function put(el: Element, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** Tabela de comprimento acumulado de uma polilinha. */
function measure(points: Point[]) {
  const acc = [0];
  for (let i = 1; i < points.length; i++) acc.push(acc[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  return acc;
}

function pointAt(points: Point[], acc: number[], d: number): Point {
  const total = acc[acc.length - 1];
  const t = Math.min(Math.max(d, 0), total);
  let i = 1;
  while (i < acc.length - 1 && acc[i] < t) i++;
  const seg = acc[i] - acc[i - 1] || 1;
  const f = (t - acc[i - 1]) / seg;
  return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * f, y: points[i - 1].y + (points[i].y - points[i - 1].y) * f };
}

/** Acelera nos primeiros 12% do tempo, velocidade constante e freia nos últimos 12%. */
const ACCEL = 0.12;
const ease = (u: number) => {
  const v = 1 / (1 - ACCEL); // velocidade de cruzeiro (fração da linha por unidade de tempo)
  if (u < ACCEL) return (v * u * u) / (2 * ACCEL);
  if (u > 1 - ACCEL) return 1 - (v * (1 - u) * (1 - u)) / (2 * ACCEL);
  return v * (u - ACCEL / 2);
};

const CARS = 3;
const FADE_MS = 700;

type Trip = {
  lineId: number;
  start: number;
  duration: number;
  reverse: boolean;
  /** Percurso já medido (calculado uma vez por viagem). */
  src?: Point[];
  pts?: Point[];
  acc?: number[];
};

export function TrainLayer({ tracks }: { tracks: TrainTrack[] }) {
  const small = useIsSmallScreen();
  const L = small ? 24 : 20; // comprimento de um carro, px
  const H = small ? 10 : 8.5;
  const GAP = small ? 2 : 1.6;

  const groupRef = useRef<SVGGElement>(null);
  const tracksRef = useRef(tracks);
  const dims = useRef({ L, GAP });
  useEffect(() => {
    tracksRef.current = tracks;
    dims.current = { L, GAP };
  });

  useEffect(() => {
    let frame = 0;
    let next = 0; // posição na rotação de linhas, compartilhada pelos trens
    let runs = 0;
    const trips: (Trip | null)[] = Array(TRAINS).fill(null);
    // Cada trem sai a cada 45 s; o trem k começa k × 15 s depois do primeiro.
    const due: number[] = [];
    let t0: number | null = null;

    const running = (now: number, except: number) =>
      trips.filter((tr, k): tr is Trip => k !== except && tr !== null && now - tr.start <= tr.duration);

    const dispatch = (slot: number, now: number) => {
      const eligible = tracksRef.current.filter((t) => t.speed > 0 && t.points.length > 1);
      trips[slot] = null;
      if (!eligible.length) return;
      const order = dispatchOrder(eligible);
      const busy = running(now, slot).map((tr) => eligible.find((t) => t.lineId === tr.lineId)).filter(Boolean) as TrainTrack[];
      // Pula linhas que já têm trem ou que cruzam uma delas: os trens não se encontram.
      const avoid = (id: number) => {
        const st = eligible.find((t) => t.lineId === id)!.stations;
        return busy.some((b) => b.lineId === id || b.stations.some((s) => st.includes(s)));
      };
      const i = pickNext(order, next % order.length, avoid);
      if (i === -1) return;
      const t = eligible[eligible.findIndex((x) => x.lineId === order[i])];
      next = i + 1;
      trips[slot] = { lineId: t.lineId, start: now, duration: tripMs(t.stations.length, t.speed), reverse: runs++ % 2 === 1 };
    };

    const draw = (g: SVGGElement, trip: Trip | null, now: number) => {
      const t = trip && tracksRef.current.find((x) => x.lineId === trip.lineId);
      if (!trip || !t || t.speed <= 0 || now - trip.start > trip.duration) {
        put(g, "visibility", "hidden");
        return;
      }
      const raw = (now - trip.start) / trip.duration;
      if (!trip.pts || trip.src !== t.points) {
        trip.src = t.points;
        trip.pts = trip.reverse ? [...t.points].reverse() : t.points;
        trip.acc = measure(trip.pts);
      }
      const pts = trip.pts;
      const acc = trip.acc!;
      const total = acc[acc.length - 1];
      const { L, GAP } = dims.current;
      const trainLen = CARS * L + (CARS - 1) * GAP;
      // A frente vai de 0 até o fim; o trem entra e sai inteiro na linha.
      const head = trainLen + ease(raw) * (total - trainLen);
      const cars = g.children;
      for (let c = 0; c < CARS; c++) {
        const front = head - c * (L + GAP);
        const a = pointAt(pts, acc, front);
        const b = pointAt(pts, acc, front - L);
        const ang = Math.atan2(a.y - b.y, a.x - b.x);
        const deg = (ang * 180) / Math.PI;
        // Mantém o desenho "de pé" quando o trem anda para a esquerda.
        const flip = Math.cos(ang) < 0 ? " scale(1 -1)" : "";
        // transform via CSS: o navegador move o carro sem refazer o layout do SVG.
        const car = cars[c] as SVGGElement;
        const tf = `translate(${((a.x + b.x) / 2).toFixed(1)}px, ${((a.y + b.y) / 2).toFixed(1)}px) rotate(${deg.toFixed(1)}deg)${flip ? " scale(1, -1)" : ""}`;
        if (car.dataset.tf !== tf) {
          car.dataset.tf = tf;
          car.style.transform = tf;
        }
      }
      const elapsed = now - trip.start;
      const fade = Math.min(1, elapsed / FADE_MS, (trip.duration - elapsed) / FADE_MS);
      put(g, "opacity", Math.max(0, fade).toFixed(2));
      put(g, "visibility", "visible");
      if (g.dataset.train !== t.color) {
        g.dataset.train = t.color;
        g.style.setProperty("--train", t.color);
      }
    };

    // Só anima com o mapa na tela e a aba visível; o tempo parado não conta,
    // então o trem continua de onde estava. 30 quadros/s bastam para o trem.
    let onScreen = true;
    let paused = 0; // ms acumulados fora da tela
    let stoppedAt: number | null = null;
    let last = -Infinity;
    const svg = groupRef.current?.ownerSVGElement;
    const io =
      svg && "IntersectionObserver" in window
        ? new IntersectionObserver(([e]) => {
            onScreen = e.isIntersecting;
            if (onScreen && !frame) frame = requestAnimationFrame(tick);
          })
        : null;
    if (svg) io?.observe(svg);

    const tick = (raw: number) => {
      frame = 0;
      if (!onScreen || document.visibilityState !== "visible") {
        stoppedAt ??= raw;
        return; // retoma pelo IntersectionObserver ou pelo visibilitychange
      }
      if (stoppedAt !== null) {
        paused += raw - stoppedAt;
        stoppedAt = null;
      }
      if (raw - last < 32) {
        frame = requestAnimationFrame(tick);
        return;
      }
      last = raw;
      const now = raw - paused;
      if (t0 === null) {
        t0 = now;
        for (let k = 0; k < TRAINS; k++) due[k] = now + k * STAGGER_MS;
      }
      for (let k = 0; k < TRAINS; k++) {
        if (now >= due[k]) {
          dispatch(k, now);
          due[k] = now + DISPATCH_MS;
        }
      }
      const root = groupRef.current;
      if (root) for (let k = 0; k < TRAINS; k++) draw(root.children[k] as SVGGElement, trips[k], now);
      frame = requestAnimationFrame(tick);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && !frame) frame = requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", onVisible);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <g ref={groupRef} aria-hidden="true" pointerEvents="none">
      {Array.from({ length: TRAINS }, (_, k) => (
        <g key={k} visibility="hidden">
          {Array.from({ length: CARS }, (_, c) => (
            <Car key={c} L={L} H={H} nose={c === 0 ? "front" : c === CARS - 1 ? "back" : null} />
          ))}
        </g>
      ))}
    </g>
  );
}

/** Um carro de perfil, centrado em (0,0), frente para +x. */
function Car({ L, H, nose }: { L: number; H: number; nose: "front" | "back" | null }) {
  const [x0, x1, y0, y1] = [-L / 2, L / 2, -H / 2, H / 2];
  const n = H * 0.85; // tamanho do bico
  const body =
    nose === "front"
      ? `M${x0} ${y0}H${x1 - n}Q${x1} ${y0 + H * 0.1} ${x1} ${y1 - H * 0.2}V${y1}H${x0}Z`
      : nose === "back"
        ? `M${x1} ${y0}H${x0 + n}Q${x0} ${y0 + H * 0.1} ${x0} ${y1 - H * 0.2}V${y1}H${x1}Z`
        : `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
  const windows = 3;
  const ww = L * 0.15;
  const wh = H * 0.3;
  const usable = L - (nose ? n : 0) - L * 0.12;
  const startX = (nose === "back" ? x0 + n : x0) + L * 0.06;
  const step = usable / windows;
  return (
    <g>
      <path d={body} fill="none" stroke="#060d22" strokeWidth={3} strokeLinejoin="round" />
      <path d={body} fill="#0d1836" stroke="#ffffff" strokeWidth={1.1} strokeLinejoin="round" />
      {Array.from({ length: windows }, (_, i) => (
        <rect key={i} x={startX + i * step + (step - ww) / 2} y={y0 + H * 0.2} width={ww} height={wh} rx={0.4} fill="#dce8ff" />
      ))}
      {nose && (
        <path
          d={nose === "front" ? `M${x1 - n * 0.75} ${y0 + H * 0.2}H${x1 - n * 0.2}L${x1 - n * 0.05} ${y0 + H * 0.5}H${x1 - n * 0.75}Z` : `M${x0 + n * 0.75} ${y0 + H * 0.2}H${x0 + n * 0.2}L${x0 + n * 0.05} ${y0 + H * 0.5}H${x0 + n * 0.75}Z`}
          fill="#dce8ff"
        />
      )}
      <rect x={x0 + 0.8} y={y1 - H * 0.32} width={L - 1.6} height={H * 0.18} fill="var(--train)" />
    </g>
  );
}
