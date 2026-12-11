// Alertas por notificação no navegador: o que o aparelho acompanha e a
// inscrição no serviço de push. Sem segredo (chave publicável e chave VAPID
// pública). O que acompanhar fica no aparelho; o servidor só recebe o
// endpoint da inscrição e a lista de linhas.

import type { PublicSupabase } from "./ratings.ts";

export const ALERTS_KEY = "nextsampa:alertas";

export interface RouteAlert {
  /** "origem>destino", a mesma chave das rotas salvas. */
  key: string;
  lines: number[];
}

export interface AlertPrefs {
  lines: number[];
  routes: RouteAlert[];
  /** Última vez que o servidor confirmou a inscrição (ms). */
  syncedAt: number | null;
}

export const EMPTY_PREFS: AlertPrefs = { lines: [], routes: [], syncedAt: null };

const ids = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n) && n > 0 && n < 100))].slice(0, 20) : [];

/** Lê as preferências, descartando o que não tiver o formato esperado. */
export function parsePrefs(raw: string | null): AlertPrefs {
  if (!raw) return EMPTY_PREFS;
  try {
    const v = JSON.parse(raw) as Partial<AlertPrefs>;
    const routes = Array.isArray(v.routes)
      ? v.routes
          .filter((r): r is RouteAlert => !!r && typeof r.key === "string" && r.key.length <= 120)
          .map((r) => ({ key: r.key, lines: ids(r.lines) }))
          .filter((r) => r.lines.length > 0)
          .slice(0, 10)
      : [];
    return { lines: ids(v.lines), routes, syncedAt: typeof v.syncedAt === "number" ? v.syncedAt : null };
  } catch {
    return EMPTY_PREFS;
  }
}

/** Linhas que o servidor precisa conhecer: as seguidas e as das rotas com alerta. */
export function wantedLines(prefs: AlertPrefs): number[] {
  return [...new Set([...prefs.lines, ...prefs.routes.flatMap((r) => r.lines)])].sort((a, b) => a - b).slice(0, 20);
}

export type PushSupport = "ok" | "unsupported" | "ios-install" | "denied";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return ios && !standalone ? "ios-install" : "unsupported";
  }
  if (ios && !standalone) return "ios-install";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}

async function rpc<T>(sb: PublicSupabase, fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${sb.url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: sb.key, "content-type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** base64url → bytes (formato da chave VAPID). */
export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const b64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

export type AlertsFailure = "denied" | "unsupported" | "not_ready" | "server" | "too_many";

export class AlertsError extends Error {
  readonly reason: AlertsFailure;
  constructor(reason: AlertsFailure, message: string) {
    super(message);
    this.reason = reason;
  }
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((r) => setTimeout(() => r(null), 8000)),
  ]);
  if (!reg) throw new AlertsError("unsupported", "O app ainda não terminou de carregar. Tente de novo em alguns segundos.");
  return reg;
}

/**
 * Deixa o servidor com exatamente estas linhas para este aparelho. Lista
 * vazia cancela a inscrição. Chame a partir de um toque do usuário: o pedido
 * de permissão do navegador exige isso.
 */
export async function syncSubscription(sb: PublicSupabase, lines: number[]): Promise<void> {
  if (lines.length === 0) {
    if (!("serviceWorker" in navigator)) return;
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await rpc(sb, "push_unsubscribe", { p_endpoint: sub.endpoint });
      await sub.unsubscribe().catch(() => {});
    }
    return;
  }

  if (pushSupport() === "unsupported" || pushSupport() === "ios-install") {
    throw new AlertsError("unsupported", "Este navegador não recebe notificações.");
  }
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") {
    throw new AlertsError("denied", "As notificações estão bloqueadas para este site. Libere nas configurações do navegador.");
  }

  const key = await rpc<string | null>(sb, "push_vapid_public_key", {});
  if (!key) throw new AlertsError("not_ready", "Os alertas ainda estão sendo ativados no servidor. Tente de novo em alguns minutos.");
  const appKey = base64UrlToBytes(key);

  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options.applicationServerKey, appKey)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey });

  const json = sub.toJSON();
  const result = await rpc<{ ok: boolean; reason?: string }>(sb, "push_subscribe", {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh ?? "",
    p_auth: json.keys?.auth ?? "",
    p_lines: lines,
  });
  if (!result.ok) {
    if (result.reason === "too_many_from_network") {
      throw new AlertsError("too_many", "Muitas inscrições desta rede agora. Tente de novo mais tarde.");
    }
    throw new AlertsError("server", "Não foi possível ativar os alertas neste aparelho.");
  }
}
