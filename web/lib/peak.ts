// Horário de pico TÍPICO do transporte em São Paulo (padrão de demanda, não
// medição ao vivo): manhã 6h–9h (mais intenso 7h–8h30), fim da tarde
// 17h–19h30 (auge por volta das 18h) e um pico moderado no almoço, 12h–14h.
// Vale de segunda a sexta; feriados não são considerados.

export type PeakLevel = "intense" | "peak" | "moderate" | "off";

export interface PeakInfo {
  level: PeakLevel;
  /** Rótulo curto: "Horário de pico", "Pico moderado"... */
  label: string;
  /** Faixa em vigor, ex.: "6h–9h". null fora do pico. */
  window: string | null;
  /** Próxima janela de pico (hoje ou no próximo dia útil). */
  next: { label: string; window: string; day: "hoje" | "amanhã" | "segunda" } | null;
}

export interface Window {
  from: number; // minutos desde 0h
  to: number;
  level: Exclude<PeakLevel, "off">;
  label: string;
  window: string;
}

const h = (hour: number, min = 0) => hour * 60 + min;

// Ordem importa: a faixa mais intensa vem antes da que a contém.
export const WINDOWS: Window[] = [
  { from: h(7), to: h(8, 30), level: "intense", label: "Auge do pico da manhã (7h–8h30)", window: "6h–9h" },
  { from: h(6), to: h(9), level: "peak", label: "Pico da manhã", window: "6h–9h" },
  { from: h(12), to: h(14), level: "moderate", label: "Pico moderado do almoço", window: "12h–14h" },
  { from: h(17, 30), to: h(18, 30), level: "intense", label: "Auge do pico da tarde (por volta das 18h)", window: "17h–19h30" },
  { from: h(17), to: h(19, 30), level: "peak", label: "Pico da tarde", window: "17h–19h30" },
];

// Janelas "de anúncio" (as externas), para dizer qual é o próximo pico.
const MAIN = [WINDOWS[1], WINDOWS[4]];

/** Dia da semana (0 = domingo) e minutos do dia no fuso de São Paulo. */
export function saoPauloClock(date: Date): { weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { weekday, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export function peakAt(date: Date): PeakInfo {
  const { weekday, minutes } = saoPauloClock(date);
  const workday = weekday >= 1 && weekday <= 5;
  const current = workday ? WINDOWS.find((w) => minutes >= w.from && minutes < w.to) : undefined;

  let next: PeakInfo["next"] = null;
  const later = workday ? MAIN.find((w) => w.from > minutes) : undefined;
  if (later) next = { label: later.label, window: later.window, day: "hoje" };
  else {
    // Próximo dia útil: sexta à noite, sábado e domingo → segunda.
    const day = weekday === 5 || weekday === 6 ? "segunda" : weekday === 0 ? "amanhã" : "amanhã";
    next = { label: MAIN[0].label, window: MAIN[0].window, day: weekday === 0 ? "amanhã" : day };
  }

  if (!current) return { level: "off", label: workday ? "Fora do horário de pico" : "Fim de semana", window: null, next };
  return { level: current.level, label: current.label, window: current.window, next };
}
