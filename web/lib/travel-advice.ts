// "Quando ir": junta o horário de funcionamento publicado (operating-hours)
// com o padrão típico de pico de São Paulo (peak) para dizer quais faixas do
// dia costumam ser mais tranquilas. É recomendação a partir de padrão, não
// medição de lotação: a interface diz isso sempre que mostra o resultado.

import { formatMinutes, hoursOf } from "./operating-hours.ts";
import { saoPauloClock, WINDOWS } from "./peak.ts";

export type DayLevel = "closed" | "intense" | "peak" | "moderate" | "calm";

export interface DaySegment {
  from: number; // minutos desde 0h
  to: number;
  level: DayLevel;
}

export interface TravelAdvice {
  /** Frase principal: "Bom momento para ir", "Horário de pico agora"… */
  headline: string;
  detail: string;
  level: DayLevel;
  /** Faixas tranquilas do dia, ex.: ["9h–12h", "14h–17h"]. */
  calmWindows: string[];
  segments: DaySegment[];
  /** Linhas consideradas sem horário publicado (CPTM, 6). */
  unknownHoursLines: number[];
  weekend: boolean;
}

const DAY = 24 * 60;
const DEFAULT_SPAN = { open: 4 * 60 + 40, close: DAY }; // Metrô: 4h40 à 0h

/** Janela em que TODAS as linhas com horário publicado estão abertas nesse dia da semana. */
function serviceSpan(lineIds: number[], weekday: number) {
  let open = -Infinity;
  let close = Infinity;
  const unknown: number[] = [];
  let known = 0;
  let closedToday = false;
  for (const id of lineIds) {
    const h = hoursOf(id);
    if (h.kind === "unpublished") {
      unknown.push(id);
      continue;
    }
    const span = h.spans.find((s) => s.days.includes(weekday));
    if (!span) {
      // Ex.: Linha 17 aos domingos (sem horário publicado).
      unknown.push(id);
      closedToday = true;
      continue;
    }
    known++;
    open = Math.max(open, span.open);
    close = Math.min(close, span.close);
  }
  if (!known) return { ...DEFAULT_SPAN, unknown, assumed: true, closedToday };
  return { open, close, unknown, assumed: false, closedToday };
}

function peakLevel(minutes: number, workday: boolean): DayLevel {
  if (!workday) return "calm";
  return WINDOWS.find((w) => minutes >= w.from && minutes < w.to)?.level ?? "calm";
}

export function daySegments(span: { open: number; close: number }, workday: boolean): DaySegment[] {
  const cuts = new Set([0, span.open, span.close, DAY]);
  if (workday) for (const w of WINDOWS) cuts.add(w.from).add(w.to);
  const sorted = [...cuts].filter((m) => m >= 0 && m <= DAY).sort((a, b) => a - b);
  const out: DaySegment[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const [from, to] = [sorted[i - 1], sorted[i]];
    if (from === to) continue;
    const mid = (from + to) / 2;
    const level = mid < span.open || mid >= span.close ? "closed" : peakLevel(mid, workday);
    const last = out[out.length - 1];
    if (last && last.level === level) last.to = to;
    else out.push({ from, to, level });
  }
  return out;
}

const range = (a: number, b: number) => `${formatMinutes(a)}–${formatMinutes(b)}`;

export function travelAdvice(date: Date, lineIds: number[] = []): TravelAdvice {
  const { weekday, minutes } = saoPauloClock(date);
  const workday = weekday >= 1 && weekday <= 5;
  const span = serviceSpan(lineIds, weekday);
  const segments = daySegments(span, workday);
  const calmWindows = segments.filter((s) => s.level === "calm").map((s) => range(s.from, s.to));
  const current = segments.find((s) => minutes >= s.from && minutes < s.to) ?? segments[segments.length - 1];
  const nextOf = (pred: (s: DaySegment) => boolean) => segments.find((s) => s.from > minutes && pred(s));
  const base = { level: current.level, calmWindows, segments, unknownHoursLines: span.unknown, weekend: !workday };

  if (current.level === "closed") {
    const opens = nextOf((s) => s.level !== "closed");
    return {
      ...base,
      headline: "Fora do horário de operação",
      detail: opens ? `Abre às ${formatMinutes(opens.from)}.` : `Amanhã abre por volta das ${formatMinutes(span.open)}.`,
    };
  }

  if (current.level === "calm") {
    const peak = nextOf((s) => s.level === "peak" || s.level === "intense" || s.level === "moderate");
    const soon = peak && peak.from - minutes <= 45;
    return {
      ...base,
      headline: soon ? "Saia agora, se puder" : "Bom momento para ir",
      detail: !workday
        ? "Fim de semana: sem pico típico."
        : peak
          ? soon
            ? `O pico começa às ${formatMinutes(peak.from)}; até lá os trens costumam estar mais vazios.`
            : `Fora do pico. O próximo começa às ${formatMinutes(peak.from)}.`
          : "Sem mais pico hoje.",
    };
  }

  // Em pico (ou moderado): quando volta a ficar tranquilo?
  const calm = nextOf((s) => s.level === "calm");
  const intense = current.level === "intense";
  return {
    ...base,
    headline: current.level === "moderate" ? "Movimento moderado agora" : intense ? "Auge do pico agora" : "Horário de pico agora",
    detail: calm
      ? `Se der para esperar, fica mais tranquilo a partir das ${formatMinutes(calm.from)}.`
      : "Se der para esperar, amanhã cedo costuma ser mais tranquilo.",
  };
}
