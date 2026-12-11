// Envio dos alertas por notificação (Web Push), depois de cada rodada do coletor.
//
// O banco decide O QUE avisar (push_due_alerts: só mudanças que entram ou saem
// de falha, no máximo um aviso por linha a cada 10 min). Aqui só montamos o
// texto, ciframos para cada aparelho e entregamos ao serviço de push.
// Sem dependências: a cifragem (RFC 8291 + VAPID) é injetada, para este
// arquivo rodar igual nos testes (Node) e na Edge Function (Deno).

export interface PushTarget {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface DueAlert {
  line_id: number;
  line_name: string;
  status: string;
  status_label: string;
  is_disruption: boolean;
  detail: string | null;
  previous_status: string;
  previous_label: string | null;
  subscriptions: PushTarget[];
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag: string;
}

/** Pedido HTTP pronto (já cifrado e assinado) para um aparelho. */
export interface PushRequest {
  endpoint: string;
  headers: Record<string, string>;
  body: Uint8Array<ArrayBuffer>;
}

export type Encrypt = (target: PushTarget, payload: string, options: { urgency: "high" | "normal"; topic: string }) => PushRequest;
export type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;

/** Só os serviços de push dos navegadores (o banco confere o mesmo). */
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

export function isPushEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && PUSH_HOST.test(u.hostname);
  } catch {
    return false;
  }
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/** Texto da notificação. Só o que a fonte oficial informou, sem inventar causa. */
export function alertMessage(a: DueAlert): PushMessage {
  const title = clip(`Linha ${a.line_id}–${a.line_name}: ${a.status_label}`, 80);
  let body: string;
  if (a.is_disruption) {
    body = a.detail ? clip(a.detail, 180) : "Confira a situação da linha antes de sair.";
  } else {
    const ended = a.previous_label ? `Terminou: ${a.previous_label.toLowerCase()}.` : "A ocorrência terminou.";
    body = a.status === "normal" ? `A linha voltou à operação normal. ${ended}` : `${a.status_label}. ${ended}`;
  }
  return { title, body, url: `/linha/${a.line_id}`, tag: `linha-${a.line_id}` };
}

export interface DispatchDeps {
  rpc: Rpc;
  encrypt: Encrypt;
  fetch?: typeof fetch;
  /** Entregas em paralelo. */
  concurrency?: number;
}

export interface DispatchResult {
  alerts: number;
  ok: number;
  gone: number;
  failed: number;
}

/** Uma rodada: pede ao banco os avisos devidos, entrega e informa o resultado. */
export async function dispatchPush(deps: DispatchDeps): Promise<DispatchResult> {
  const doFetch = deps.fetch ?? fetch;
  const alerts = (await deps.rpc<DueAlert[] | null>("push_due_alerts", {})) ?? [];
  const ok: string[] = [];
  const gone: string[] = [];
  const failed: string[] = [];

  const jobs: (() => Promise<void>)[] = [];
  for (const alert of alerts) {
    const message = alertMessage(alert);
    const payload = JSON.stringify(message);
    const options = { urgency: alert.is_disruption ? "high" : "normal", topic: message.tag } as const;
    for (const target of alert.subscriptions) {
      jobs.push(async () => {
        if (!isPushEndpoint(target.endpoint)) {
          gone.push(target.id);
          return;
        }
        try {
          const req = deps.encrypt(target, payload, options);
          const headers = { ...req.headers };
          delete headers["Content-Length"];
          const res = await doFetch(req.endpoint, {
            method: "POST",
            headers,
            body: req.body,
            signal: AbortSignal.timeout(10_000),
          });
          await res.body?.cancel();
          if (res.status === 404 || res.status === 410) gone.push(target.id);
          else if (res.ok) ok.push(target.id);
          else failed.push(target.id);
        } catch {
          failed.push(target.id);
        }
      });
    }
  }

  const width = Math.max(1, deps.concurrency ?? 8);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(width, jobs.length) }, async () => {
      while (next < jobs.length) await jobs[next++]();
    }),
  );

  if (ok.length || gone.length || failed.length) {
    await deps.rpc("push_report", { p_ok: ok, p_gone: gone, p_failed: failed });
  }
  return { alerts: alerts.length, ok: ok.length, gone: gone.length, failed: failed.length };
}

export interface VapidKeys {
  public: string;
  private: string;
}

/** Par VAPID do Vault; gera e guarda na primeira vez (a privada não sai do servidor). */
export async function ensureVapidKeys(rpc: Rpc, generate: () => VapidKeys): Promise<VapidKeys> {
  const current = await rpc<VapidKeys | null>("push_vapid_keys", {});
  if (current) return current;
  const fresh = generate();
  return rpc<VapidKeys>("push_vapid_store", { p_public: fresh.public, p_private: fresh.private });
}
