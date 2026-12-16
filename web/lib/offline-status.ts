// Última situação das linhas guardada no aparelho, para mostrar sem internet.
// É a mesma leitura que a pessoa já viu; sem conexão, aparece sempre com o
// horário da leitura, nunca como situação atual.

import type { CurrentLine, LineStatus } from "./types";

export const SNAPSHOT_KEY = "nextsampa:ultima-situacao";

export interface SnapshotLine {
  id: number;
  name: string;
  color: string;
  /** null quando a leitura já estava velha ou a linha não tem fonte. */
  status: LineStatus | null;
  detail: string | null;
  /** Quando o coletor leu a operadora (ISO). */
  seenAt: string | null;
}

export interface Snapshot {
  /** Quando o aparelho recebeu a leitura (ms). */
  savedAt: number;
  lines: SnapshotLine[];
}

/** Versão enxuta das linhas, para mandar ao navegador. */
export function toSnapshotLines(lines: CurrentLine[]): SnapshotLine[] {
  return lines.map((l) => ({
    id: l.line_id,
    name: l.line_name,
    color: l.color_hex,
    status: l.is_stale ? null : l.status,
    detail: l.is_stale ? null : (l.detail_title ?? l.status_text ?? null),
    seenAt: l.last_seen_at,
  }));
}

/** Junta a leitura nova à guardada: cada linha fica com a leitura mais recente. */
export function mergeSnapshot(prev: Snapshot | null, lines: SnapshotLine[], now: number): Snapshot {
  const byId = new Map((prev?.lines ?? []).map((l) => [l.id, l]));
  for (const l of lines) {
    const old = byId.get(l.id);
    if (!old || !old.seenAt || !l.seenAt || Date.parse(l.seenAt) >= Date.parse(old.seenAt)) byId.set(l.id, l);
  }
  return { savedAt: now, lines: [...byId.values()].sort((a, b) => a.id - b.id) };
}

/** Horário da leitura mais recente entre as linhas (ou de quando foi guardada). */
export function snapshotTime(s: Snapshot): number {
  const seen = s.lines.map((l) => (l.seenAt ? Date.parse(l.seenAt) : NaN)).filter(Number.isFinite);
  return seen.length ? Math.max(...seen) : s.savedAt;
}

export function parseSnapshot(raw: string | null): Snapshot | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Snapshot;
    if (typeof s?.savedAt !== "number" || !Array.isArray(s.lines)) return null;
    return s;
  } catch {
    return null;
  }
}

export function readSnapshot(): Snapshot | null {
  try {
    return parseSnapshot(localStorage.getItem(SNAPSHOT_KEY));
  } catch {
    return null;
  }
}

export function saveSnapshot(lines: SnapshotLine[]) {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(mergeSnapshot(readSnapshot(), lines, Date.now())));
  } catch {
    // Sem armazenamento: só não haverá cópia offline.
  }
}

/** "14:32" e "há 12 min" / "há 2 h" / "ontem". */
export function formatAge(ts: number, now: number): { time: string; ago: string } {
  const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(ts);
  const min = Math.max(0, Math.round((now - ts) / 60_000));
  const ago = min < 1 ? "agora há pouco" : min < 60 ? `há ${min} min` : min < 24 * 60 ? `há ${Math.round(min / 60)} h` : `há ${Math.round(min / 1440)} dia(s)`;
  return { time, ago };
}
