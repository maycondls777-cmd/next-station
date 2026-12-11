import { describe, expect, it } from "vitest";
import {
  alertMessage,
  dispatchPush,
  ensureVapidKeys,
  isPushEndpoint,
  type DueAlert,
  type Encrypt,
  type PushTarget,
} from "../../supabase/functions/_shared/push/dispatch.ts";

const target = (id: string, endpoint = `https://fcm.googleapis.com/fcm/send/${id}`): PushTarget => ({
  id,
  endpoint,
  p256dh: "B".repeat(87),
  auth: "a".repeat(22),
});

const alert = (over: Partial<DueAlert> = {}): DueAlert => ({
  line_id: 3,
  line_name: "Vermelha",
  status: "reduced_speed",
  status_label: "Velocidade reduzida",
  is_disruption: true,
  detail: "Falha de equipamento entre Sé e Brás.",
  previous_status: "normal",
  previous_label: "Operação normal",
  subscriptions: [target("a")],
  ...over,
});

const encrypt: Encrypt = (t, payload, options) => ({
  endpoint: t.endpoint,
  headers: { "Content-Length": "1", Urgency: options.urgency, Topic: options.topic, "X-Payload": payload },
  body: new Uint8Array([1, 2, 3]),
});

function fakeRpc(alerts: DueAlert[] | null) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const rpc = async <T,>(fn: string, args: Record<string, unknown>): Promise<T> => {
    calls.push({ fn, args });
    return (fn === "push_due_alerts" ? alerts : { removed: 0 }) as T;
  };
  return { rpc, calls };
}

describe("texto do alerta", () => {
  it("falha: título com linha e situação, corpo com o detalhe da fonte", () => {
    const m = alertMessage(alert());
    expect(m.title).toBe("Linha 3–Vermelha: Velocidade reduzida");
    expect(m.body).toBe("Falha de equipamento entre Sé e Brás.");
    expect(m.url).toBe("/linha/3");
    expect(m.tag).toBe("linha-3");
  });
  it("falha sem detalhe não inventa causa", () => {
    expect(alertMessage(alert({ detail: null })).body).toBe("Confira a situação da linha antes de sair.");
  });
  it("normalização diz o que terminou", () => {
    const m = alertMessage(alert({ status: "normal", status_label: "Operação normal", is_disruption: false, detail: null, previous_label: "Paralisada" }));
    expect(m.body).toBe("A linha voltou à operação normal. Terminou: paralisada.");
  });
  it("detalhe longo é cortado", () => {
    expect(alertMessage(alert({ detail: "x ".repeat(300) })).body.length).toBeLessThanOrEqual(180);
  });
});

describe("serviços de push aceitos", () => {
  it("aceita os dos navegadores e recusa o resto", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/x")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isPushEndpoint("https://wns2-bl2p.notify.windows.com/w/?token=x")).toBe(true);
    expect(isPushEndpoint("http://fcm.googleapis.com/x")).toBe(false);
    expect(isPushEndpoint("https://fcm.googleapis.com.evil.example/x")).toBe(false);
    expect(isPushEndpoint("https://169.254.169.254/latest")).toBe(false);
    expect(isPushEndpoint("não é url")).toBe(false);
  });
});

describe("envio", () => {
  it("entrega, separa removidas e falhas e informa o banco", async () => {
    const { rpc, calls } = fakeRpc([
      alert({ subscriptions: [target("ok"), target("gone"), target("err"), target("boom"), target("bad", "https://evil.example/x")] }),
    ]);
    const seen: { url: string; headers: Record<string, string> }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seen.push({ url, headers: init.headers as Record<string, string> });
      if (url.endsWith("/gone")) return new Response(null, { status: 410 });
      if (url.endsWith("/err")) return new Response("x", { status: 500 });
      if (url.endsWith("/boom")) throw new Error("rede");
      return new Response(null, { status: 201 });
    }) as typeof fetch;

    const r = await dispatchPush({ rpc, encrypt, fetch: fetchImpl });
    expect(r).toEqual({ alerts: 1, ok: 1, gone: 2, failed: 2 });
    expect(seen.map((s) => s.url)).not.toContain("https://evil.example/x");
    expect(seen[0].headers["Content-Length"]).toBeUndefined();
    expect(seen[0].headers.Urgency).toBe("high");
    expect(seen[0].headers.Topic).toBe("linha-3");
    expect(JSON.parse(seen[0].headers["X-Payload"]).title).toBe("Linha 3–Vermelha: Velocidade reduzida");

    const report = calls.find((c) => c.fn === "push_report")!.args;
    expect(report.p_ok).toEqual(["ok"]);
    expect([...(report.p_gone as string[])].sort()).toEqual(["bad", "gone"]);
    expect([...(report.p_failed as string[])].sort()).toEqual(["boom", "err"]);
  });

  it("normalização vai com urgência normal", async () => {
    const { rpc } = fakeRpc([alert({ status: "normal", status_label: "Operação normal", is_disruption: false })]);
    let urgency = "";
    await dispatchPush({
      rpc,
      encrypt,
      fetch: (async (_u: string, init: RequestInit) => {
        urgency = (init.headers as Record<string, string>).Urgency;
        return new Response(null, { status: 201 });
      }) as typeof fetch,
    });
    expect(urgency).toBe("normal");
  });

  it("sem avisos: não chama o relatório", async () => {
    const { rpc, calls } = fakeRpc([]);
    expect(await dispatchPush({ rpc, encrypt, fetch: (() => { throw new Error("não deveria enviar"); }) as typeof fetch })).toEqual({
      alerts: 0,
      ok: 0,
      gone: 0,
      failed: 0,
    });
    expect(calls.map((c) => c.fn)).toEqual(["push_due_alerts"]);
  });
});

describe("chaves VAPID", () => {
  it("usa as do Vault quando existem", async () => {
    let generated = 0;
    const rpc = async <T,>(): Promise<T> => ({ public: "P", private: "k" }) as T;
    expect(await ensureVapidKeys(rpc, () => (generated++, { public: "x", private: "y" }))).toEqual({ public: "P", private: "k" });
    expect(generated).toBe(0);
  });
  it("gera e guarda na primeira vez", async () => {
    const calls: string[] = [];
    const rpc = async <T,>(fn: string, args: Record<string, unknown>): Promise<T> => {
      calls.push(fn);
      return (fn === "push_vapid_keys" ? null : { public: args.p_public, private: args.p_private }) as T;
    };
    expect(await ensureVapidKeys(rpc, () => ({ public: "novo", private: "segredo" }))).toEqual({ public: "novo", private: "segredo" });
    expect(calls).toEqual(["push_vapid_keys", "push_vapid_store"]);
  });
});
