// Linha do tempo de ocorrências: junta cada ocorrência (line_incidents) com os
// períodos de estado gravados durante ela (line_status_periods), que são as
// atualizações que a operadora publicou. Lógica pura, sem rede.

import type { Incident, LineStatus } from "./types";

const TZ = "America/Sao_Paulo";

/** Período como chega para a linha do tempo. */
export interface FeedPeriod {
  line_id: number;
  status: LineStatus;
  status_text: string;
  detail_text: string | null;
  started_at: string;
}

export type IncidentEndKind = "normalized" | "closed" | "other";

export interface IncidentUpdate {
  at: string;
  status: LineStatus;
  text: string;
}

export interface FeedIncident {
  incident: Incident;
  /** Atualizações da operadora enquanto a falha durou, em ordem. */
  updates: IncidentUpdate[];
  /** Como terminou (null = em andamento). */
  end: { at: string; kind: IncidentEndKind; text: string } | null;
  source: string;
}

export interface FeedDay {
  /** AAAA-MM-DD no horário de São Paulo. */
  key: string;
  label: string;
  incidents: FeedIncident[];
}

/**
 * Fonte de cada linha, igual aos adaptadores do coletor
 * (supabase/functions/_shared/live/sources): Motiva para 8 e 9, quadro
 * "Direto do Metrô" para as demais.
 */
export function sourceForLine(lineId: number): string {
  return lineId === 8 || lineId === 9 ? "Motiva" : "Direto do Metrô";
}

const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dayLabelFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });

export const dayKey = (iso: string) => dayKeyFmt.format(new Date(iso));

/** "Hoje", "Ontem" ou "sábado, 12 de dezembro". */
export function dayLabel(key: string, now: string): string {
  if (key === dayKey(now)) return "Hoje";
  const yesterday = new Date(new Date(now).getTime() - 86_400_000).toISOString();
  if (key === dayKey(yesterday)) return "Ontem";
  // Meio-dia em SP (UTC-3) cai sempre no mesmo dia do calendário.
  const label = dayLabelFmt.format(new Date(`${key}T15:00:00Z`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const norm = (s: string | null | undefined) => (s ?? "").trim().replace(/\s+/g, " ");

/** Texto de uma atualização: o detalhe da operadora, ou a situação quando não há detalhe. */
function updateText(p: FeedPeriod): string {
  const detail = norm(p.detail_text);
  return detail || norm(p.status_text);
}

function endOf(p: FeedPeriod | undefined, at: string): { at: string; kind: IncidentEndKind; text: string } {
  if (p?.status === "normal") return { at, kind: "normalized", text: "Situação normalizada. Ocorrência encerrada." };
  if (p?.status === "closed") return { at, kind: "closed", text: "Operação encerrada pelo horário de funcionamento." };
  const situation = p ? norm(p.status_text) : "";
  return { at, kind: "other", text: situation ? `Ocorrência encerrada. A operadora passou a informar: ${situation}.` : "Ocorrência encerrada." };
}

/**
 * Monta a linha do tempo. `periods` pode trazer períodos de qualquer linha e
 * horário; só entram os que começam dentro de cada ocorrência.
 */
export function buildIncidentFeed(incidents: Incident[], periods: FeedPeriod[], now: string): FeedDay[] {
  const byLine = new Map<number, FeedPeriod[]>();
  for (const p of periods) {
    if (!Number.isFinite(Date.parse(p.started_at))) continue;
    const list = byLine.get(p.line_id) ?? [];
    list.push(p);
    byLine.set(p.line_id, list);
  }
  for (const list of byLine.values()) list.sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));

  const items: FeedIncident[] = incidents
    .filter((i) => Number.isFinite(Date.parse(i.started_at)))
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
    .map((incident) => {
      const start = Date.parse(incident.started_at);
      const endMs = incident.ended_at ? Date.parse(incident.ended_at) : Number.POSITIVE_INFINITY;
      const linePeriods = byLine.get(incident.line_id) ?? [];

      const updates: IncidentUpdate[] = [];
      for (const p of linePeriods) {
        const t = Date.parse(p.started_at);
        if (t < start || t >= endMs) continue;
        const text = updateText(p);
        // A fonte às vezes regrava o mesmo texto; só conta o que mudou.
        if (text && updates.at(-1)?.text !== text) updates.push({ at: p.started_at, status: p.status, text });
      }
      if (updates.length === 0) {
        const text = norm(incident.first_detail_text) || norm(incident.first_status_text);
        if (text) updates.push({ at: incident.started_at, status: incident.worst_status, text });
      }

      let end: FeedIncident["end"] = null;
      if (incident.ended_at) {
        const closing = linePeriods.find((p) => Math.abs(Date.parse(p.started_at) - endMs) < 1000);
        end = endOf(closing, incident.ended_at);
      }
      return { incident, updates, end, source: sourceForLine(incident.line_id) };
    });

  const days: FeedDay[] = [];
  for (const item of items) {
    const key = dayKey(item.incident.started_at);
    let day = days.at(-1);
    if (!day || day.key !== key) {
      day = { key, label: dayLabel(key, now), incidents: [] };
      days.push(day);
    }
    day.incidents.push(item);
  }
  return days;
}

/** Conta ocorrências por linha. */
export function countByLine(incidents: { line_id: number }[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const i of incidents) counts[i.line_id] = (counts[i.line_id] ?? 0) + 1;
  return counts;
}
