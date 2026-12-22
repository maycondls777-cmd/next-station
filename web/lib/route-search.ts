// Validação e montagem da resposta de POST /api/v1/routes/search.
// Puro (sem rede): usado pela API e pelos testes.

import { ROUTE_PREFERENCES, type LineCondition, type RoutePlan, type RoutePreference } from "./routing.ts";
import type { Network } from "./network.ts";
import { FARE } from "./fares.ts";
import { transfersAt } from "./operating-hours.ts";

export interface RouteSearchInput {
  origin: string;
  destination: string;
  preference: RoutePreference;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: { field: string; message: string }[] };

const STATION_ID = /^[a-z0-9-]{1,80}$/;

export function parseRouteSearch(body: unknown, network: Network): Parsed<RouteSearchInput> {
  const errors: { field: string; message: string }[] = [];
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", message: "Envie um objeto JSON." }] };
  }
  const b = body as Record<string, unknown>;
  const station = (field: "origin" | "destination") => {
    const v = b[field];
    if (typeof v !== "string" || !STATION_ID.test(v)) {
      errors.push({ field, message: "Informe o id de uma estação (ex.: \"se\")." });
      return "";
    }
    if (!network.stations[v]) errors.push({ field, message: `Estação "${v}" não existe na rede.` });
    return v;
  };
  const origin = station("origin");
  const destination = station("destination");
  if (origin && destination && origin === destination) {
    errors.push({ field: "destination", message: "Origem e destino são a mesma estação." });
  }
  let preference: RoutePreference = "fastest";
  if (b.preference !== undefined) {
    if (typeof b.preference === "string" && b.preference in ROUTE_PREFERENCES) preference = b.preference as RoutePreference;
    else errors.push({ field: "preference", message: `Use um de: ${Object.keys(ROUTE_PREFERENCES).join(", ")}.` });
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: { origin, destination, preference } };
}

export interface RouteSearchLine {
  id: number;
  name: string;
  color: string;
  status: string | null;
  disruption: boolean;
  unknown: boolean;
  /** Texto oficial da ocorrência, quando a linha tem falha em andamento. */
  detail: string | null;
}

export interface RouteSearchStep {
  kind: "ride" | "transfer" | "walk";
  line: number | null;
  from: { id: string; name: string };
  to: { id: string; name: string };
  /** Estações intermediárias + destino do trecho (só em ride). */
  stops: number;
  seconds: number;
}

export interface RouteSearchOption {
  labels: string[];
  minutes: number;
  seconds: number;
  transfers: number;
  walkSeconds: number;
  lines: RouteSearchLine[];
  steps: RouteSearchStep[];
  warnings: string[];
  /** Tarifa do trajeto nos trilhos; null quando não há trecho de trem. */
  fare: RouteFare | null;
}

export interface RouteFare {
  /** Tarifa unitária, em centavos: uma por viagem nas integrações gratuitas. */
  cents: number;
  /** Com Bilhete Único, entre 4h e 5h35 (Madrugador). */
  earlyCents: number;
  /** Baldeações em que a transferência gratuita tem horário restrito. */
  notes: string[];
}

export interface RouteSearchResult {
  origin: { id: string; name: string };
  destination: { id: string; name: string };
  preference: RoutePreference;
  options: RouteSearchOption[];
  excludedLines: RouteSearchLine[];
  notice: string;
}

export const ROUTE_NOTICE =
  "Tempos estimados pela distância entre as estações e a velocidade típica de cada modo, com 5 min por baldeação. Não há tabela oficial de tempos.";

export function describePlan(
  plan: RoutePlan,
  input: RouteSearchInput,
  network: Network,
  conditions: Record<number, LineCondition>,
): RouteSearchResult {
  const st = (id: string) => ({ id, name: network.stations[id]?.name ?? id });
  const lineInfo = (id: number): RouteSearchLine => {
    const l = network.lines.find((x) => x.id === id);
    const c = conditions[id];
    return {
      id,
      name: l?.name ?? `Linha ${id}`,
      color: l?.color ?? "#888888",
      status: c?.label ?? null,
      disruption: c?.disruption ?? false,
      unknown: !c || c.unknown,
      detail: c?.detail ?? null,
    };
  };

  const options = plan.routes.map((r): RouteSearchOption => {
    const steps: RouteSearchStep[] = [];
    for (let i = 0; i <= r.legs.length; i++) {
      for (const c of r.changes.filter((x) => x.afterLeg === i)) {
        steps.push({ kind: c.kind, line: null, from: st(c.at), to: st(c.to), stops: 0, seconds: Math.round(c.seconds) });
      }
      const leg = r.legs[i];
      if (!leg) continue;
      steps.push({
        kind: "ride",
        line: leg.lineId,
        from: st(leg.stations[0]),
        to: st(leg.stations[leg.stations.length - 1]),
        stops: leg.stations.length - 1,
        seconds: Math.round(leg.seconds),
      });
    }

    const lines = r.lines.filter((id, i, all) => all.indexOf(id) === i).map(lineInfo);
    const warnings: string[] = [];
    for (const l of lines) {
      if (l.disruption) {
        const base = `${l.name}: ${l.status ?? "ocorrência em andamento"}.`;
        warnings.push(l.detail ? `${base} ${l.detail.replace(/\s+([,.;])/g, "$1").trim()}` : base);
      }
    }
    const unknown = lines.filter((l) => l.unknown).map((l) => l.name);
    if (unknown.length) warnings.push(`Sem situação oficial agora: ${unknown.join(", ")}.`);
    if (r.changes.some((c) => c.kind === "walk")) warnings.push("Inclui trecho a pé entre estações (tempo estimado).");

    // Nas integrações dentro dos trilhos paga-se uma tarifa só. Onde a
    // transferência gratuita tem horário (ex.: Tatuapé), mostra a regra.
    const notes: string[] = [];
    for (const c of r.changes) {
      for (const rule of transfersAt(c.at, [c.fromLine, c.toLine])) {
        if (!rule.limited) continue;
        // As regras de horário são da passagem Metrô ↔ linha da regra: um lado
        // tem de ser a linha da regra e o outro, uma linha de metrô.
        const other = rule.lines.includes(c.fromLine) ? c.toLine : rule.lines.includes(c.toLine) ? c.fromLine : null;
        if (other === null || network.lines.find((l) => l.id === other)?.mode !== "metro") continue;
        // "Bloqueio de transferência gratuita Metrô ↔ Linha 11: seg. a sex. ..." →
        // "Tatuapé: transferência gratuita Metrô ↔ Linha 11 só seg. a sex. ..."
        const m = rule.text.match(/^Bloqueio de transferência gratuita (.+?): (.+)$/);
        const name = network.stations[c.at]?.name ?? c.at;
        const note = m ? `${name}: transferência gratuita ${m[1]} só ${m[2]} Fora disso, confira a cobrança no local.` : `${name}: ${rule.text}`;
        if (!notes.includes(note)) notes.push(note);
      }
    }
    const fare: RouteFare | null =
      r.legs.length > 0 ? { cents: FARE.unitario, earlyCents: FARE.madrugador, notes } : null;

    return {
      fare,
      labels: r.labels,
      minutes: Math.round(r.seconds / 60),
      seconds: Math.round(r.seconds),
      transfers: r.transfers,
      walkSeconds: Math.round(r.walkSeconds),
      lines,
      steps,
      warnings,
    };
  });

  return {
    origin: st(input.origin),
    destination: st(input.destination),
    preference: input.preference,
    options,
    excludedLines: plan.excludedLines.map(lineInfo),
    notice: ROUTE_NOTICE,
  };
}
