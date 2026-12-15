// Espelho dos objetos do banco usados pelo front (ver DATABASE.md).

export type LineStatus =
  | "normal"
  | "reduced_speed"
  | "partial"
  | "paralyzed"
  | "special"
  | "closed"
  | "unavailable"
  | "unknown";

export interface CurrentLine {
  line_id: number;
  line_name: string;
  color_hex: string;
  operator_id: string | null;
  mode: string | null;
  status: LineStatus | null;
  status_label: string | null;
  severity: number | null;
  is_disruption: boolean;
  status_text: string | null;
  detail_title: string | null;
  detail_text: string | null;
  status_since: string | null;
  last_seen_at: string | null;
  is_stale: boolean;
  incident_id: number | null;
  incident_started_at: string | null;
  /** Contrato com o motor de rotas (leitura velha = utilizável, fator 1). */
  route_usable?: boolean | null;
  route_time_factor?: number | string | null;
}

export interface Period {
  line_id: number;
  status: LineStatus;
  status_text: string;
  detail_text: string | null;
  started_at: string;
  ended_at: string | null;
  last_seen_at: string;
}

export interface Availability {
  line_id: number;
  line_name: string;
  observed_seconds: number;
  service_seconds: number;
  normal_seconds: number;
  disrupted_seconds: number;
  normal_ratio: number | null;
  undisrupted_ratio: number | null;
  incidents: number;
  avg_incident_seconds: number | null;
}

export interface Incident {
  incident_id: number;
  line_id: number;
  line_name?: string;
  color_hex?: string;
  started_at: string;
  ended_at: string | null;
  is_ongoing: boolean;
  duration_seconds: number;
  confirmed_seconds: number;
  worst_status: LineStatus;
  worst_status_label: string;
  first_status_text: string;
  first_detail_text: string | null;
  last_detail_text: string | null;
}

export interface HeatmapCell {
  line_id: number;
  day_of_week: number;
  hour: number;
  observed_seconds: number;
  service_seconds: number;
  normal_seconds: number;
  disrupted_seconds: number;
}

export interface CollectorHealth {
  lastRunAt: string | null;
  lastRunOk: boolean | null;
  lastError: string | null;
  lastOkAt: string | null;
  firstRunAt: string | null;
  /** Momento da consulta; base para "há X min". */
  checkedAt: string;
}
