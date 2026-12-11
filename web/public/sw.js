// Service worker da Nextsampa.
// - Navegação: sempre pela rede (a situação das linhas precisa ser atual).
//   Sem conexão, mostra /offline, que lista as rotas salvas no aparelho.
// - Arquivos estáticos do Next (/_next/static, com hash no nome): cache
//   primeiro, para a página offline funcionar sem rede.
// - Nada de dados da API em cache: situação velha não pode parecer atual.
// - Push: alertas das linhas acompanhadas (enviados pelo coletor, ver
//   supabase/functions/collect-live-status/push.ts). Mesmo "tag" por linha:
//   o aviso novo substitui o anterior e toca de novo.

const CACHE = "nextsampa-shell-v2";
const STATIC = "nextsampa-static-v1";
const OFFLINE_URL = "/offline";
const REFRESH_MS = 60 * 60 * 1000;
let lastRefresh = 0;

/** Guarda /offline e os arquivos que ela usa (JS, CSS, fontes). */
async function cacheOfflineShell() {
  const res = await fetch(OFFLINE_URL, { cache: "no-store" });
  if (!res.ok) return;
  const html = await res.clone().text();
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) || [])];
  const [shell, statics] = await Promise.all([caches.open(CACHE), caches.open(STATIC)]);
  await shell.put(OFFLINE_URL, res);
  await shell.addAll(["/icon-192.png"]);
  await Promise.all(assets.map((a) => statics.match(a).then((hit) => hit || statics.add(a).catch(() => {}))));
  lastRefresh = Date.now();
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheOfflineShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== STATIC).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          // Depois de um deploy os arquivos mudam: renova a cópia offline de tempos em tempos.
          if (Date.now() - lastRefresh > REFRESH_MS) event.waitUntil(cacheOfflineShell().catch(() => {}));
          return res;
        })
        .catch(() => caches.match(OFFLINE_URL)),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC).then((c) =>
        c.match(event.request).then(
          (hit) =>
            hit ||
            fetch(event.request).then((res) => {
              if (res.ok) c.put(event.request, res.clone());
              return res;
            }),
        ),
      ),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Nextsampa", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { url: data.url || "/" },
      tag: data.tag,
      renotify: Boolean(data.tag),
      lang: "pt-BR",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url === url);
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
