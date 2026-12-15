import { describe, expect, it } from "vitest";
import {
  createScrollLock,
  hashFor,
  idFromHash,
  MAX_DEPTH,
  metroItemsKey,
  nextFocusIndex,
  normalizeMetroItems,
  pickActiveIndex,
  resolveActiveIndex,
} from "../../web/lib/metro-toc";

const ok = normalizeMetroItems([
  { id: "a", label: "A" },
  { id: "b", label: "B", depth: 1 },
  { id: "c", label: "C" },
]).items;

describe("normalizeMetroItems", () => {
  it("lista válida passa sem avisos", () => {
    const r = normalizeMetroItems([{ id: "a", label: "A" }, { id: "b", label: "B", depth: 1 }]);
    expect(r.issues).toEqual([]);
    expect(r.items).toEqual([
      { id: "a", label: "A", depth: 0 },
      { id: "b", label: "B", depth: 1 },
    ]);
  });

  it("descarta id vazio, texto vazio e id repetido, avisando", () => {
    const r = normalizeMetroItems([
      { id: "a", label: "A" },
      { id: "", label: "Sem id" },
      { id: "b", label: "  " },
      { id: "a", label: "A de novo" },
      { id: " c ", label: " C " },
    ]);
    expect(r.items.map((it) => it.id)).toEqual(["a", "c"]);
    expect(r.items[1].label).toBe("C");
    expect(r.issues).toHaveLength(3);
  });

  it("não pula nível e respeita o máximo", () => {
    const r = normalizeMetroItems([
      { id: "a", label: "A", depth: 2 },
      { id: "b", label: "B", depth: 5 },
      { id: "c", label: "C", depth: 9 },
      { id: "d", label: "D", depth: -1 },
      { id: "e", label: "E", depth: Number.NaN },
    ]);
    expect(r.items.map((it) => it.depth)).toEqual([0, 1, MAX_DEPTH, 0, 0]);
    expect(r.issues.length).toBeGreaterThan(0);
  });

  it("item com campo que lança ao ser lido é ignorado, sem quebrar", () => {
    const evil = Object.defineProperty({ id: "x" }, "label", {
      get() {
        throw new Error("boom");
      },
    }) as { id: string; label: string };
    const r = normalizeMetroItems([evil, { id: "a", label: "A", depth: "2" as unknown as number }]);
    expect(r.items).toEqual([{ id: "a", label: "A", depth: 0 }]);
    expect(r.issues.length).toBe(2);
  });

  it("entrada que não é lista não quebra", () => {
    expect(normalizeMetroItems(undefined).items).toEqual([]);
    expect(normalizeMetroItems(null).items).toEqual([]);
    // @ts-expect-error dado inválido de propósito
    expect(normalizeMetroItems("x").issues).toHaveLength(1);
    // @ts-expect-error item nulo de propósito
    expect(normalizeMetroItems([null, { id: "a", label: "A" }]).items).toHaveLength(1);
  });
});

describe("chave e estação ativa", () => {
  it("a chave muda só quando o conteúdo muda", () => {
    const again = normalizeMetroItems([
      { id: "a", label: "A" },
      { id: "b", label: "B", depth: 1 },
      { id: "c", label: "C" },
    ]).items;
    expect(metroItemsKey(again)).toBe(metroItemsKey(ok));
    expect(metroItemsKey(ok.slice(0, 2))).not.toBe(metroItemsKey(ok));
  });

  it("id desconhecido cai na primeira estação; lista vazia dá -1", () => {
    expect(resolveActiveIndex(ok, "c")).toBe(2);
    expect(resolveActiveIndex(ok, "zzz")).toBe(0);
    expect(resolveActiveIndex(ok, undefined)).toBe(0);
    expect(resolveActiveIndex([], "a")).toBe(-1);
  });
});

describe("hash", () => {
  it("lê com ou sem codificação e ignora o que não está na lista", () => {
    const items = normalizeMetroItems([{ id: "seção 1", label: "S" }, { id: "b", label: "B" }]).items;
    expect(idFromHash(hashFor("seção 1"), items)).toBe("seção 1");
    expect(idFromHash("#b", items)).toBe("b");
    expect(idFromHash("#nada", items)).toBeNull();
    expect(idFromHash("#", items)).toBeNull();
    expect(idFromHash("", items)).toBeNull();
    expect(idFromHash("#%E0%A4%A", items)).toBeNull(); // malformado não lança
  });
});

describe("teclado", () => {
  it("setas, Home e End ficam dentro da lista", () => {
    expect(nextFocusIndex("ArrowDown", 0, 3)).toBe(1);
    expect(nextFocusIndex("ArrowDown", 2, 3)).toBe(2);
    expect(nextFocusIndex("ArrowUp", 0, 3)).toBe(0);
    expect(nextFocusIndex("Home", 2, 3)).toBe(0);
    expect(nextFocusIndex("End", 0, 3)).toBe(2);
    expect(nextFocusIndex("a", 0, 3)).toBeNull();
    expect(nextFocusIndex("ArrowDown", -1, 3)).toBeNull();
    expect(nextFocusIndex("ArrowDown", 0, 0)).toBeNull();
  });
});

describe("pickActiveIndex", () => {
  it("escolhe a última seção que já passou do deslocamento", () => {
    expect(pickActiveIndex([-300, -20, 400], 120, false)).toBe(1);
    expect(pickActiveIndex([300, 600], 120, false)).toBe(0);
  });
  it("no fim da página, a última seção existente", () => {
    expect(pickActiveIndex([-900, -500, 600, null], 120, true)).toBe(2);
  });
  it("seções ausentes ou valores inválidos são ignorados", () => {
    expect(pickActiveIndex([null, -10, Number.NaN], 120, false)).toBe(1);
    expect(pickActiveIndex([null, null], 120, true)).toBe(0);
  });
});

describe("createScrollLock", () => {
  it("trava após o clique e solta quando a rolagem para", () => {
    const lock = createScrollLock({ idleMs: 100, maxMs: 2000 });
    lock.lock(0);
    expect(lock.isLocked(10)).toBe(true);
    // Rolagem contínua mantém a trava além da janela inicial.
    for (let t = 50; t <= 900; t += 50) lock.touch(t);
    expect(lock.isLocked(950)).toBe(true);
    // Sem eventos por mais de idleMs: solta.
    expect(lock.isLocked(1100)).toBe(false);
  });
  it("touch não encurta a trava inicial", () => {
    const lock = createScrollLock({ idleMs: 100, maxMs: 2000 });
    lock.lock(0);
    lock.touch(5);
    expect(lock.isLocked(300)).toBe(true);
  });
  it("teto máximo mesmo com rolagem sem fim, e release imediato", () => {
    const lock = createScrollLock({ idleMs: 100, maxMs: 1000 });
    lock.lock(0);
    for (let t = 0; t <= 3000; t += 50) lock.touch(t);
    expect(lock.isLocked(1001)).toBe(false);
    lock.lock(5000);
    lock.release();
    expect(lock.isLocked(5001)).toBe(false);
  });
});
