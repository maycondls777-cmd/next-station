"use client";

import { WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { LineBadge, StatusPill } from "@/components/status";
import { formatAge, parseSnapshot, SNAPSHOT_KEY, snapshotTime } from "@/lib/offline-status";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Se o aparelho está com conexão (no servidor, sempre sim). */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

const SSR = "\u0000ssr";
function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}
function rawSnapshot(): string {
  try {
    return localStorage.getItem(SNAPSHOT_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Última leitura guardada; undefined enquanto a página ainda não abriu no navegador. */
function useSavedSnapshot() {
  const raw = useSyncExternalStore(subscribeStorage, rawSnapshot, () => SSR);
  return useMemo(() => (raw === SSR ? undefined : parseSnapshot(raw)), [raw]);
}

/** Relógio que anda a cada 30 s, para o "há X min" (no servidor, 0). */
const TICK = 30_000;
function subscribeClock(cb: () => void) {
  const id = window.setInterval(cb, TICK);
  return () => window.clearInterval(id);
}
function useNow(): number {
  return useSyncExternalStore(subscribeClock, () => Math.floor(Date.now() / TICK) * TICK, () => 0);
}

// A página offline já mostra a última leitura: o aviso flutuante some nela.
let offlinePageOpen = 0;
const pageListeners = new Set<() => void>();
function subscribePage(cb: () => void) {
  pageListeners.add(cb);
  return () => {
    pageListeners.delete(cb);
  };
}
function setOfflinePage(delta: number) {
  offlinePageOpen += delta;
  pageListeners.forEach((l) => l());
}

/**
 * Aviso no rodapé quando a internet cai: a página continua com a última
 * leitura, e o aviso diz de que horas ela é. Quando o sinal volta, some.
 */
export function OfflineNotice() {
  const online = useOnline();
  const now = useNow();
  const snap = useSavedSnapshot();
  const onOfflinePage = useSyncExternalStore(subscribePage, () => offlinePageOpen > 0, () => false);

  if (online || onOfflinePage) return null;
  const age = snap ? formatAge(snapshotTime(snap), now) : null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-xl items-start gap-3 rounded-2xl border border-warning/40 bg-surface-1/95 p-3.5 text-sm shadow-2xl backdrop-blur-md lg:bottom-4"
    >
      <WifiOff className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
      <p className="leading-relaxed text-ink-2">
        <span className="font-semibold text-ink">Sem internet.</span>{" "}
        {age ? (
          <>
            A situação das linhas na tela é a da leitura das <span className="font-medium text-ink">{age.time}</span> ({age.ago}).
          </>
        ) : (
          "A situação das linhas na tela pode estar desatualizada."
        )}{" "}
        Atualiza sozinho quando o sinal voltar.
      </p>
    </div>
  );
}

/** Como estavam as linhas na última leitura guardada (página /offline). */
export function LastKnownStatus() {
  const router = useRouter();
  const now = useNow();
  const snap = useSavedSnapshot();

  useEffect(() => {
    setOfflinePage(1);
    return () => setOfflinePage(-1);
  }, []);

  // Sinal de volta: abre a situação atual. Sem internet, o service worker
  // mostra esta página no endereço que a pessoa tentou abrir; recarrega ele.
  useEffect(() => {
    const back = () => {
      if (window.location.pathname === "/offline") router.replace("/");
      else window.location.reload();
    };
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [router]);

  if (snap === undefined) return null;
  if (!snap || snap.lines.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-rule p-4 text-sm text-ink-2">
        Ainda não há leitura guardada neste aparelho. Abra a{" "}
        <Link href="/" className="font-medium text-brand-2 underline-offset-2 hover:underline">
          página inicial
        </Link>{" "}
        com internet uma vez e ela fica disponível aqui.
      </p>
    );
  }
  const age = formatAge(snapshotTime(snap), now);
  return (
    <div className="space-y-3">
      <p className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm leading-relaxed text-ink">
        Leitura das <span className="font-semibold">{age.time}</span> ({age.ago}). Pode ter mudado desde então.
      </p>
      <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule">
        {snap.lines.map((l) => (
          <li key={l.id} className="flex items-center gap-3 py-2.5 pl-3 pr-16 sm:pr-3">
            <LineBadge id={l.id} color={l.color} />
            <span className="min-w-0 flex-1 truncate text-sm text-ink">{l.name}</span>
            <StatusPill status={l.status} />
          </li>
        ))}
      </ul>
    </div>
  );
}
