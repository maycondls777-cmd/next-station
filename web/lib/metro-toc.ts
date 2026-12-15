/**
 * Regras do MetroPathToc que não dependem de React nem do DOM: validação dos
 * itens, escolha da estação ativa, leitura do #hash, teclado e a trava do
 * scroll spy durante a rolagem suave. Tudo aqui é testável em Node.
 */

export interface MetroTocItemInput {
  id: string;
  label: string;
  depth?: number;
}

export interface MetroTocItem {
  id: string;
  label: string;
  /** Inteiro entre 0 e MAX_DEPTH. */
  depth: number;
}

/** Profundidade máxima de ramificação desenhada. */
export const MAX_DEPTH = 2;

/**
 * Limpa a lista recebida para que o componente nunca quebre por dado ruim:
 * - descarta itens sem id ou sem texto;
 * - mantém só a primeira ocorrência de um id repetido (chaves do React e
 *   alvos de rolagem precisam ser únicos);
 * - força a profundidade a um inteiro entre 0 e MAX_DEPTH, sem pular nível
 *   (uma ramificação nível 2 só existe abaixo de uma de nível 1).
 * `issues` descreve o que foi corrigido, para aviso em desenvolvimento.
 */
export function normalizeMetroItems(input: readonly MetroTocItemInput[] | null | undefined): {
  items: MetroTocItem[];
  issues: string[];
} {
  const items: MetroTocItem[] = [];
  const issues: string[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(input)) return { items, issues: input == null ? issues : ["items não é uma lista"] };

  for (const raw of input) {
    let id = "";
    let label = "";
    let rawDepth: unknown;
    try {
      id = typeof raw?.id === "string" ? raw.id.trim() : "";
      label = typeof raw?.label === "string" ? raw.label.trim() : "";
      rawDepth = raw?.depth;
    } catch {
      issues.push("item ignorado: não foi possível ler seus campos");
      continue;
    }
    if (!id || !label) {
      issues.push(`item ignorado: id ou texto vazio (${JSON.stringify(id)})`);
      continue;
    }
    if (seen.has(id)) {
      issues.push(`id repetido ignorado: "${id}"`);
      continue;
    }
    seen.add(id);

    const asked = typeof rawDepth === "number" && Number.isFinite(rawDepth) ? Math.trunc(rawDepth) : 0;
    const prev = items.length ? items[items.length - 1].depth : -1;
    const depth = Math.min(Math.max(asked, 0), MAX_DEPTH, prev + 1);
    if (rawDepth !== undefined && (typeof rawDepth !== "number" || depth !== asked)) issues.push(`profundidade de "${id}" ajustada de ${String(rawDepth)} para ${depth}`);
    items.push({ id, label, depth });
  }
  return { items, issues };
}

/** Assinatura estável da lista: muda só quando ids, textos ou níveis mudam. */
export function metroItemsKey(items: readonly MetroTocItem[]) {
  return items.map((it) => `${it.depth}:${it.id}:${it.label}`).join("\n");
}

/** Índice do id na lista; -1 se não estiver (lista vazia ou id desconhecido). */
export function indexOfId(items: readonly MetroTocItem[], id: string | null | undefined) {
  if (!id) return -1;
  return items.findIndex((it) => it.id === id);
}

/** Índice exibido: o do id, ou a primeira estação se o id não existir. */
export function resolveActiveIndex(items: readonly MetroTocItem[], id: string | null | undefined) {
  if (items.length === 0) return -1;
  return Math.max(0, indexOfId(items, id));
}

/** Lê "#secao" (com ou sem codificação) e devolve o id se ele estiver na lista. */
export function idFromHash(hash: string | null | undefined, items: readonly MetroTocItem[]) {
  if (!hash || hash === "#") return null;
  let id = hash.startsWith("#") ? hash.slice(1) : hash;
  try {
    id = decodeURIComponent(id);
  } catch {
    // %E0%A4%A malformado: usa o texto como veio.
  }
  return indexOfId(items, id) >= 0 ? id : null;
}

/** Fragmento seguro para href e history: codifica espaços e acentos. */
export function hashFor(id: string) {
  return `#${encodeURIComponent(id)}`;
}

/** Para onde as teclas levam o foco; null quando a tecla não é de navegação. */
export function nextFocusIndex(key: string, current: number, length: number): number | null {
  if (length <= 0 || current < 0) return null;
  switch (key) {
    case "ArrowDown":
      return Math.min(current + 1, length - 1);
    case "ArrowUp":
      return Math.max(current - 1, 0);
    case "Home":
      return 0;
    case "End":
      return length - 1;
    default:
      return null;
  }
}

/**
 * Estação ativa a partir do topo de cada seção na tela (null = seção não
 * encontrada na página). É a última seção cujo topo já passou do
 * deslocamento; no fim da página, a última que existe.
 */
export function pickActiveIndex(tops: readonly (number | null)[], offset: number, atBottom: boolean) {
  if (atBottom) {
    for (let i = tops.length - 1; i >= 0; i--) if (tops[i] !== null) return i;
  }
  let active = 0;
  tops.forEach((top, i) => {
    if (top !== null && Number.isFinite(top) && top <= offset) active = i;
  });
  return active;
}

/**
 * Trava do scroll spy durante a rolagem disparada por um clique: sem ela, o
 * spy veria as seções passando e moveria o trem para trás e para frente.
 * A trava cai quando a rolagem para (nenhum evento por `idleMs`), com um
 * teto de `maxMs` caso o evento de fim de rolagem não chegue.
 */
export function createScrollLock({ idleMs = 140, maxMs = 2500 } = {}) {
  let until = 0;
  let hardUntil = 0;
  return {
    lock(now: number) {
      until = now + idleMs * 4; // a rolagem suave leva alguns quadros para começar
      hardUntil = now + maxMs;
    },
    /** Chamado a cada evento de rolagem enquanto travado. */
    touch(now: number) {
      if (now < hardUntil) until = Math.max(until, Math.min(now + idleMs, hardUntil));
    },
    release() {
      until = 0;
      hardUntil = 0;
    },
    isLocked(now: number) {
      return now < until && now < hardUntil;
    },
  };
}

export type ScrollLock = ReturnType<typeof createScrollLock>;
