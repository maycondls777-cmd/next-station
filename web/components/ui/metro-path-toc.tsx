"use client";

import { motion, useReducedMotion } from "framer-motion";
import { TrainFront } from "lucide-react";
import {
  Component,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ErrorInfo,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { buildMetroGeometry, METRO_DEFAULTS, stationX, type MetroGeometry } from "@/lib/metro-geometry";
import {
  createScrollLock,
  hashFor,
  idFromHash,
  indexOfId,
  metroItemsKey,
  nextFocusIndex,
  normalizeMetroItems,
  resolveActiveIndex,
  type MetroTocItem,
  type MetroTocItemInput,
} from "@/lib/metro-toc";
import { cn } from "@/lib/utils";
import { devWarn, useLatest, useScrollSpy, useStationLayout, useTrainMotion } from "./metro-path-toc-hooks";

export type MetroPathTocItem = MetroTocItemInput;

export type MetroSelectSource = "click" | "keyboard" | "scroll";

export interface MetroPathTocProps {
  /** Estações, na ordem da página. Itens sem id, sem texto ou com id repetido são ignorados. */
  items: readonly MetroPathTocItem[];
  /** Estação ativa controlada. Se o id não estiver na lista, vale a primeira estação. */
  activeId?: string;
  /** Estação inicial quando não controlado (senão: o #hash da URL, senão a primeira). */
  defaultActiveId?: string;
  onSelect?: (id: string, source: MetroSelectSource) => void;
  title?: string;
  showHeader?: boolean;
  /** Contador "02 / 08". */
  showProgress?: boolean;
  /** Fundo sutil atrás da estação ativa. */
  showActiveHighlight?: boolean;
  /** Preenche o trecho já percorrido com a cor da linha. */
  showMetroLineHighlight?: boolean;
  /** Acompanha a rolagem da página e move o trem sozinho. */
  enableScrollSpy?: boolean;
  /** Distância do topo da janela usada pelo scroll spy (px). */
  scrollOffset?: number;
  /** Cor da linha; padrão: azul da marca. */
  lineColor?: string;
  /** "auto" herda o tema do contêiner. */
  theme?: "auto" | "light" | "dark";
  className?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const TRAIN_W = 18;
const TRAIN_H = 22;

/** Trem de metrô em vista frontal: corpo, para-brisa, faixa da linha, faróis e truque. */
function MetroTrain() {
  return (
    <g transform={`translate(${-TRAIN_W / 2} ${-TRAIN_H / 2})`}>
      <rect x="4" y="19.2" width="10" height="2.3" rx="1" className="fill-[var(--metro-train-dark)]" />
      <rect x="1.5" y="0.5" width="15" height="19" rx="4.2" className="fill-[var(--metro-train)]" />
      <rect x="6" y="1.9" width="6" height="1.3" rx="0.6" className="fill-[var(--metro-glass)]" opacity="0.7" />
      <rect x="3.6" y="4.2" width="10.8" height="6.4" rx="1.6" className="fill-[var(--metro-glass)]" />
      <rect x="1.5" y="12" width="15" height="1.7" className="fill-[var(--metro-line)]" />
      <circle cx="4.9" cy="16.2" r="1.15" fill="#ffd76a" />
      <circle cx="13.1" cy="16.2" r="1.15" fill="#ffd76a" />
      <rect x="7.6" y="15.5" width="2.8" height="1.4" rx="0.5" className="fill-[var(--metro-train-dark)]" />
    </g>
  );
}

interface MetroSvgLayerProps {
  geometry: MetroGeometry;
  width: number;
  height: number;
  activeIndex: number;
  hoverIndex: number | null;
  showMetroLineHighlight: boolean;
  trackRef: React.RefObject<SVGPathElement | null>;
  traveledRef: React.RefObject<SVGPathElement | null>;
  trainGroupRef: React.RefObject<SVGGElement | null>;
  trainCutoutRef: React.RefObject<SVGRectElement | null>;
  stationRefs: React.RefObject<(SVGCircleElement | null)[]>;
}

function MetroSvgLayer({
  geometry,
  width,
  height,
  activeIndex,
  hoverIndex,
  showMetroLineHighlight,
  trackRef,
  traveledRef,
  trainGroupRef,
  trainCutoutRef,
  stationRefs,
}: MetroSvgLayerProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute left-0 top-0 overflow-visible"
      width={width}
      height={height}
    >
      {/* Linha futura: traçado neutro. */}
      <path
        ref={trackRef}
        d={geometry.d}
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-rule-strong"
      />
      {/* Trecho percorrido: preenchido pela posição do trem. */}
      {showMetroLineHighlight && (
        <path
          ref={traveledRef}
          d={geometry.d}
          fill="none"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-[var(--metro-line)]"
          strokeDasharray={`${geometry.total} ${geometry.total}`}
          strokeDashoffset={geometry.total}
        />
      )}
      {geometry.stations.map((p, i) => (
        <circle
          key={i}
          ref={(el) => {
            stationRefs.current[i] = el;
          }}
          cx={p.x}
          cy={p.y}
          r={i === activeIndex ? 6 : 4.5}
          strokeWidth={2.5}
          data-reached="false"
          className={cn(
            "fill-[var(--metro-bg)] stroke-rule-strong transition-[fill,stroke] duration-200 motion-reduce:transition-none",
            "data-[reached=true]:fill-[var(--metro-line)] data-[reached=true]:stroke-[var(--metro-line)]",
            hoverIndex === i && "stroke-[var(--metro-line)]",
          )}
        />
      ))}
      <g ref={trainGroupRef} style={{ willChange: "transform" }}>
        <rect
          ref={trainCutoutRef}
          x={-TRAIN_W / 2 - 2.5}
          y={-TRAIN_H / 2 - 2}
          width={TRAIN_W + 5}
          height={TRAIN_H + 4}
          rx={6}
          className="fill-[var(--metro-bg)]"
        />
        <MetroTrain />
      </g>
    </svg>
  );
}

/** Lê o #hash da URL sem causar diferença entre servidor e navegador. */
function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const readHash = () => window.location.hash;
const readHashOnServer = () => "";

/** Normaliza os itens e só troca a referência quando o conteúdo muda. */
function useMetroItems(input: readonly MetroPathTocItem[]) {
  const normalized = normalizeMetroItems(input);
  const key = metroItemsKey(normalized.items);
  const [stable, setStable] = useState({ key, items: normalized.items });
  if (stable.key !== key) setStable({ key, items: normalized.items });

  const issues = normalized.issues.join("; ");
  useEffect(() => {
    if (issues) devWarn(issues);
  }, [issues]);
  return { items: stable.items, key: stable.key };
}

function themeVars(lineColor: string, theme: MetroPathTocProps["theme"]) {
  return {
    "--metro-line": lineColor,
    "--metro-bg": theme === "auto" ? "var(--canvas, var(--surface))" : "var(--surface)",
    "--metro-train": "var(--strong)",
    "--metro-train-dark": "color-mix(in srgb, var(--strong) 70%, var(--ink-2))",
    "--metro-glass": "var(--surface-2)",
  } as React.CSSProperties;
}

function themeClass(theme: MetroPathTocProps["theme"]) {
  return cn(
    theme === "light" && "theme-light rounded-2xl border border-rule bg-surface p-4",
    theme === "dark" && "theme-dark rounded-2xl border border-rule bg-surface p-4",
  );
}

function MetroPathTocView({
  items: inputItems,
  activeId,
  defaultActiveId,
  onSelect,
  title = "Nesta página",
  showHeader = true,
  showProgress = true,
  showActiveHighlight = true,
  showMetroLineHighlight = true,
  enableScrollSpy = true,
  scrollOffset = 120,
  lineColor = "var(--brand)",
  theme = "auto",
  className,
}: MetroPathTocProps) {
  const uid = useId();
  const reduceMotion = useReducedMotion() ?? false;
  const { items } = useMetroItems(inputItems);

  // Estação ativa: controlada, ou interna (padrão → #hash → primeira).
  const controlled = activeId !== undefined;
  const hash = useSyncExternalStore(subscribeHash, readHash, readHashOnServer);
  const [innerId, setInnerId] = useState<string | null>(defaultActiveId ?? null);
  const currentId = controlled ? activeId : (innerId ?? idFromHash(hash, items) ?? items[0]?.id);
  const activeIndex = resolveActiveIndex(items, currentId);

  useEffect(() => {
    if (controlled && activeId && items.length && indexOfId(items, activeId) < 0) devWarn(`activeId "${activeId}" não está nos itens`);
    if (!controlled && defaultActiveId && items.length && indexOfId(items, defaultActiveId) < 0)
      devWarn(`defaultActiveId "${defaultActiveId}" não está nos itens`);
  }, [controlled, activeId, defaultActiveId, items]);

  // Voltar/avançar do navegador entre #seções também move o trem.
  useEffect(() => {
    if (controlled) return;
    const onHash = () => {
      const id = idFromHash(window.location.hash, items);
      if (id) setInnerId(id);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [controlled, items]);

  // Seleção.
  const onSelectRef = useLatest(onSelect);
  const currentIdRef = useLatest(currentId);
  const select = useCallback(
    (id: string, source: MetroSelectSource) => {
      if (!controlled) setInnerId(id);
      try {
        onSelectRef.current?.(id, source);
      } catch (err) {
        console.error("[MetroPathToc] erro em onSelect", err);
      }
    },
    [controlled, onSelectRef],
  );

  // Scroll spy: avisa só quando a seção muda, mesmo que o pai não atualize activeId.
  const lastSpyId = useRef<string | null>(null);
  const onSpy = useLatest((id: string) => {
    if (id === currentIdRef.current) {
      lastSpyId.current = null;
      return;
    }
    if (id === lastSpyId.current) return;
    lastSpyId.current = id;
    select(id, "scroll");
  });
  const [lock] = useState(createScrollLock);
  const navRef = useRef<HTMLElement>(null);
  useScrollSpy({ enabled: enableScrollSpy, items, offset: scrollOffset, navRef, lock, onActive: onSpy });

  const go = (id: string, source: MetroSelectSource, at: number) => {
    select(id, source);
    const el = document.getElementById(id);
    if (!el) {
      devWarn(`seção "${id}" não encontrada para rolar`);
      return;
    }
    // Enquanto a rolagem suave acontece, o scroll spy não muda a estação.
    lock.lock(at);
    try {
      el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    } catch {
      el.scrollIntoView();
    }
    try {
      history.replaceState(history.state, "", hashFor(id));
    } catch {
      // iframe com sandbox: segue sem atualizar o endereço.
    }
  };

  const onLinkClick = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    // Ctrl/⌘/Shift/botão do meio: deixa o navegador abrir em nova aba.
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(id, e.detail === 0 ? "keyboard" : "click", e.timeStamp);
  };

  // Medidas, geometria e trem.
  const listRef = useRef<HTMLOListElement>(null);
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const { rows, height, ready } = useStationLayout(listRef, rowRefs, items);
  const geometry = useMemo(() => (ready ? buildMetroGeometry(rows) : null), [ready, rows]);

  const trackRef = useRef<SVGPathElement>(null);
  const traveledRef = useRef<SVGPathElement>(null);
  const trainGroupRef = useRef<SVGGElement>(null);
  const trainCutoutRef = useRef<SVGRectElement>(null);
  const stationRefs = useRef<(SVGCircleElement | null)[]>([]);
  useTrainMotion(geometry ?? EMPTY_GEOMETRY, activeIndex, reduceMotion, {
    trackRef,
    traveledRef,
    trainRef: trainGroupRef,
    stationsRef: stationRefs,
  });

  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // Setas, Home e End movem o foco entre as estações.
  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    const i = linkRefs.current.findIndex((el) => el === document.activeElement);
    const to = nextFocusIndex(e.key, i, items.length);
    if (to === null) return;
    e.preventDefault();
    linkRefs.current[to]?.focus();
  };

  if (items.length === 0) return null;

  const maxDepth = Math.max(0, ...items.map((it) => it.depth));
  const svgWidth = stationX(maxDepth) + TRAIN_W;

  return (
    <nav ref={navRef} aria-label={title} className={cn(themeClass(theme), className)} style={themeVars(lineColor, theme)}>
      {showHeader && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">
            <TrainFront className="size-4 text-[var(--metro-line)]" aria-hidden="true" />
            {title}
          </p>
          {showProgress && (
            <p className="font-mono text-xs tabular-nums text-ink-2">
              <span aria-hidden="true">
                <span className="font-semibold text-strong">{pad(activeIndex + 1)}</span> / {pad(items.length)}
              </span>
              <span className="sr-only">
                Estação {activeIndex + 1} de {items.length}
              </span>
            </p>
          )}
        </div>
      )}

      <div className="relative">
        {geometry && (
          <MetroSvgLayer
            geometry={geometry}
            width={svgWidth}
            height={height}
            activeIndex={activeIndex}
            hoverIndex={hoverIndex}
            showMetroLineHighlight={showMetroLineHighlight}
            trackRef={trackRef}
            traveledRef={traveledRef}
            trainGroupRef={trainGroupRef}
            trainCutoutRef={trainCutoutRef}
            stationRefs={stationRefs}
          />
        )}
        <ol ref={listRef} onKeyDown={onKeyDown} className="relative space-y-0.5">
          {items.map((it, i) => {
            const active = i === activeIndex;
            const visited = i < activeIndex;
            const indent = stationX(it.depth) + METRO_DEFAULTS.step + 6;
            return (
              <li
                key={it.id}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
              >
                <a
                  ref={(el) => {
                    linkRefs.current[i] = el;
                  }}
                  href={hashFor(it.id)}
                  aria-current={active ? "location" : undefined}
                  onClick={(e) => onLinkClick(e, it.id)}
                  onMouseEnter={() => setHoverIndex(i)}
                  onMouseLeave={() => setHoverIndex(null)}
                  onFocus={() => setHoverIndex(i)}
                  onBlur={() => setHoverIndex(null)}
                  style={{ paddingLeft: indent }}
                  className={cn(
                    "relative block rounded-lg py-2 pr-3 text-sm leading-snug transition-colors duration-150 motion-reduce:transition-none",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2",
                    it.depth > 0 && "text-[13px]",
                    active ? "font-semibold text-strong" : visited ? "text-ink hover:text-strong" : "text-ink-2 hover:text-strong",
                  )}
                >
                  {showActiveHighlight && active && (
                    <motion.span
                      layoutId={`${uid}-metro-active`}
                      aria-hidden="true"
                      className="absolute inset-y-0 right-0 rounded-lg bg-[color-mix(in_srgb,var(--metro-line)_9%,transparent)]"
                      style={{ left: indent - 8 }}
                      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34 }}
                    />
                  )}
                  <span className="relative">{it.label}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

const EMPTY_GEOMETRY: MetroGeometry = { d: "", stations: [], lengths: [], total: 0 };

/**
 * Versão sem animação, usada se algo no sumário animado falhar: a navegação
 * continua funcionando como uma lista simples de links.
 */
function MetroTocFallback({ items, title = "Nesta página", theme = "auto", lineColor = "var(--brand)", className }: MetroPathTocProps) {
  const list: MetroTocItem[] = normalizeMetroItems(items).items;
  if (list.length === 0) return null;
  return (
    <nav aria-label={title} className={cn(themeClass(theme), className)} style={themeVars(lineColor, theme)}>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">{title}</p>
      <ol className="space-y-0.5 border-l-[3px] border-[var(--metro-line)]">
        {list.map((it) => (
          <li key={it.id}>
            <a
              href={hashFor(it.id)}
              style={{ paddingLeft: 12 + it.depth * METRO_DEFAULTS.step }}
              className="block rounded-r-lg py-2 pr-3 text-sm text-ink hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2"
            >
              {it.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

class MetroTocBoundary extends Component<{ resetKey: string; fallback: ReactNode; children: ReactNode }, { failedKey: string | null }> {
  state = { failedKey: null as string | null };
  static getDerivedStateFromError() {
    return { failedKey: "__pending__" };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({ failedKey: this.props.resetKey });
    console.error("[MetroPathToc] falha ao desenhar; usando a lista simples.", error, info.componentStack);
  }
  render() {
    const { failedKey } = this.state;
    // Uma lista de itens diferente dá nova chance à versão animada.
    const failed = failedKey === "__pending__" || failedKey === this.props.resetKey;
    return failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Sumário em forma de linha de metrô: cada tópico é uma estação e um trem
 * percorre a linha até a estação ativa.
 */
export function MetroPathToc(props: MetroPathTocProps) {
  const resetKey = metroItemsKey(normalizeMetroItems(props.items).items);
  return (
    <MetroTocBoundary resetKey={resetKey} fallback={<MetroTocFallback {...props} />}>
      <MetroPathTocView {...props} />
    </MetroTocBoundary>
  );
}
