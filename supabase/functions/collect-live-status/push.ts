// Alertas por notificação depois da coleta. Só aqui entra a biblioteca
// web-push (cifragem RFC 8291 + assinatura VAPID); a entrega é por fetch.

import webpush from "npm:web-push@3.6.7";
import { dispatchPush, ensureVapidKeys, type DispatchResult, type Encrypt, type Rpc } from "../_shared/push/dispatch.ts";

/** Quem envia, para o serviço de push saber a quem recorrer. */
const SUBJECT = "https://www.nextsampa.online";
/** Aviso com mais de 30 min já não ajuda quem vai sair de casa. */
const TTL_SECONDS = 30 * 60;

export async function runPush(rpc: Rpc): Promise<DispatchResult> {
  const keys = await ensureVapidKeys(rpc, () => {
    const k = webpush.generateVAPIDKeys();
    return { public: k.publicKey, private: k.privateKey };
  });
  const encrypt: Encrypt = (target, payload, options) => {
    const details = webpush.generateRequestDetails(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      payload,
      {
        vapidDetails: { subject: SUBJECT, publicKey: keys.public, privateKey: keys.private },
        TTL: TTL_SECONDS,
        urgency: options.urgency,
        topic: options.topic,
      },
    );
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(details.headers)) headers[k] = String(v);
    return { endpoint: details.endpoint, headers, body: new Uint8Array(details.body) };
  };
  return dispatchPush({ rpc, encrypt });
}
