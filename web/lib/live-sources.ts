// De onde vem a situação de cada linha. Espelha os adaptadores do coletor
// (supabase/functions/_shared/live/sources) e a ordem de prioridade dele.

export interface LiveSourceInfo {
  name: string;
  url: string;
}

export const LIVE_SOURCES = {
  metro: { name: "Direto do Metrô", url: "https://www.metro.sp.gov.br/" },
  motiva: { name: "Motiva", url: "https://trilhos.motiva.com.br/" },
  tic: { name: "TIC Trens", url: "https://www.tictrens.com.br/" },
} as const satisfies Record<string, LiveSourceInfo>;

const TIC_LINES = new Set([6, 7, 10, 11, 12, 13]);

export function liveSourceForLine(lineId: number): LiveSourceInfo {
  if (lineId === 8 || lineId === 9) return LIVE_SOURCES.motiva;
  if (TIC_LINES.has(lineId)) return LIVE_SOURCES.tic;
  return LIVE_SOURCES.metro;
}
