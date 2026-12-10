// Agenda da animação dos trens no mapa (ilustração, não posição real):
// um trem a cada 45 s, cada vez numa linha, sem duas linhas seguidas que se
// cruzem. Puro, para testar.

/** Intervalo entre partidas. */
export const DISPATCH_MS = 45_000;

/** Duração da viagem (visual): cresce com o tamanho da linha, sempre < 45 s no ritmo normal. */
export function tripMs(stations: number, speed: number) {
  const base = Math.min(40_000, 14_000 + stations * 1_100);
  return base / Math.max(speed, 0.3);
}

/**
 * Ordem das linhas: a cada passo, a próxima linha que não compartilha
 * estação com a anterior (para os trens não se cruzarem visualmente).
 */
export function dispatchOrder(tracks: { lineId: number; stations: string[] }[]): number[] {
  const left = [...tracks].sort((a, b) => a.lineId - b.lineId);
  const out: { lineId: number; stations: string[] }[] = [];
  while (left.length) {
    const prev = out[out.length - 1];
    const i = prev ? left.findIndex((t) => !t.stations.some((s) => prev.stations.includes(s))) : 0;
    out.push(left.splice(i === -1 ? 0 : i, 1)[0]);
  }
  return out.map((t) => t.lineId);
}

