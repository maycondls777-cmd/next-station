"use client";

import { WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useOnline } from "@/components/offline-status";
import { saveSnapshot, type SnapshotLine } from "@/lib/offline-status";

/**
 * Recarrega os dados do servidor a cada `every` segundos enquanto a aba está
 * visível. O selo "Ao vivo" indica isso; a idade do dado vem do coletor.
 * Um único temporizador (sem re-renderizar a cada segundo); com a aba em
 * segundo plano ele para, e ao voltar atualiza se o dado já venceu.
 */
export function LiveRefresh({ every = 60, snapshot }: { every?: number; snapshot?: SnapshotLine[] }) {
  const router = useRouter();
  const online = useOnline();

  // Guarda cada leitura recebida, para mostrar sem internet (ver /offline).
  useEffect(() => {
    if (snapshot?.length) saveSnapshot(snapshot);
  }, [snapshot]);

  // Sinal de volta: atualiza na hora, sem esperar o próximo ciclo.
  useEffect(() => {
    const back = () => router.refresh();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [router]);

  useEffect(() => {
    const ms = every * 1000;
    let last = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refresh = () => {
      last = Date.now();
      router.refresh();
      schedule();
    };
    const schedule = () => {
      clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      timer = setTimeout(refresh, Math.max(0, last + ms - Date.now()));
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [every, router]);

  if (!online) {
    return (
      <span
        className="inline-flex items-center gap-2 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning"
        title="Sem internet: a situação mostrada é a da última leitura"
      >
        <WifiOff className="size-3.5" aria-hidden="true" />
        Sem conexão
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border border-good/30 bg-good/10 px-2.5 py-1 text-xs font-semibold text-good"
      title={`Esta página se atualiza sozinha a cada ${every} segundos`}
    >
      <span className="live-dot size-2 rounded-full bg-good" aria-hidden="true" />
      Ao vivo
    </span>
  );
}
