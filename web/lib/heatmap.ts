// Regras do mapa de calor "falhas por dia e horário": classificação de cada
// célula (dia da semana × hora) e o resumo mostrado acima da grade.
// Puro, para poder ser testado sem o componente.

import type { HeatmapCell } from "./types.ts";

export const HEATMAP_DAYS_ORDER = [
  { dow: 1, label: "Seg", long: "Segunda" },
  { dow: 2, label: "Ter", long: "Terça" },
  { dow: 3, label: "Qua", long: "Quarta" },
  { dow: 4, label: "Qui", long: "Quinta" },
  { dow: 5, label: "Sex", long: "Sexta" },
  { dow: 6, label: "Sáb", long: "Sábado" },
  { dow: 0, label: "Dom", long: "Domingo" },
] as const;

/** Faixas de fração do tempo com falha. A cor vem do token --fail-N. */
export const FAIL_BINS = [
  { max: 0, label: "0%" },
  { max: 0.02, label: "até 2%" },
  { max: 0.05, label: "2–5%" },
  { max: 0.1, label: "5–10%" },
  { max: 0.25, label: "10–25%" },
  { max: Infinity, label: "+25%" },
] as const;

export function failBin(ratio: number): number {
  return FAIL_BINS.findIndex((b) => ratio <= b.max);
}

export type CellState =
  | { kind: "no-data" }
  | { kind: "closed"; observed: number }
  | { kind: "data"; ratio: number; bin: number; disrupted: number; service: number };

export function cellState(c: HeatmapCell | undefined): CellState {
  if (!c || c.observed_seconds <= 0) return { kind: "no-data" };
  if (c.service_seconds <= 0) return { kind: "closed", observed: c.observed_seconds };
  const ratio = Math.min(1, Math.max(0, c.disrupted_seconds / c.service_seconds));
  return { kind: "data", ratio, bin: failBin(ratio), disrupted: c.disrupted_seconds, service: c.service_seconds };
}

/** Uma hora só entra como "pior horário" com pelo menos 10 min observados. */
const MIN_SERVICE_FOR_WORST = 600;

export interface HeatmapSummary {
  serviceSeconds: number;
  disruptedSeconds: number;
  /** Fração do tempo de operação observado com falha; null sem dados. */
  ratio: number | null;
  /** Horas (dia × hora) com alguma leitura em operação, de 168. */
  coveredSlots: number;
  worst: { dow: number; hour: number; ratio: number } | null;
}

export function summarize(cells: HeatmapCell[]): HeatmapSummary {
  let service = 0;
  let disrupted = 0;
  let covered = 0;
  let worst: HeatmapSummary["worst"] = null;
  for (const c of cells) {
    if (c.observed_seconds > 0) covered++;
    if (c.service_seconds <= 0) continue;
    service += c.service_seconds;
    disrupted += c.disrupted_seconds;
    const ratio = c.disrupted_seconds / c.service_seconds;
    if (c.service_seconds >= MIN_SERVICE_FOR_WORST && ratio > 0 && (!worst || ratio > worst.ratio)) {
      worst = { dow: c.day_of_week, hour: c.hour, ratio };
    }
  }
  return {
    serviceSeconds: service,
    disruptedSeconds: disrupted,
    ratio: service > 0 ? disrupted / service : null,
    coveredSlots: covered,
    worst,
  };
}

export function dayLabel(dow: number, long = false): string {
  const d = HEATMAP_DAYS_ORDER.find((x) => x.dow === dow);
  return d ? (long ? d.long : d.label) : "";
}

/** "11h–12h" */
export function hourRange(hour: number): string {
  return `${hour}h–${(hour + 1) % 24}h`;
}

/** Horas de pico típico (seg–sex) que tocam cada coluna, para a faixa do eixo. */
export function peakHour(hour: number): "peak" | "moderate" | null {
  if ((hour >= 6 && hour < 9) || (hour >= 17 && hour < 20)) return "peak";
  if (hour >= 12 && hour < 14) return "moderate";
  return null;
}
