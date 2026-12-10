// Agenda da animação dos trens no mapa (ilustração, não posição real):
// três trens ao mesmo tempo, cada um sai a cada 45 s (defasados em 15 s),
// sempre em linhas que não se cruzam com as que já têm trem. Puro, para testar.

/** Intervalo entre partidas de um mesmo trem. */
export const DISPATCH_MS = 45_000;

/** Quantos trens circulam ao mesmo tempo. */
export const TRAINS = 3;

/** Defasagem entre os trens, para não saírem juntos. */
export const STAGGER_MS = DISPATCH_MS / TRAINS;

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


/**
 * Próxima linha na rotação a partir de `from`, pulando as que `avoid` recusa
 * (linha com trem ou que cruza uma linha com trem). -1 se nenhuma serve.
 */
export function pickNext(order: number[], from: number, avoid: (lineId: number) => boolean): number {
  for (let k = 0; k < order.length; k++) {
    const i = (from + k) % order.length;
    if (!avoid(order[i])) return i;
  }
  return -1;
}
