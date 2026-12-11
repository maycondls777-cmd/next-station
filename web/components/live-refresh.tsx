"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Recarrega os dados do servidor a cada `every` segundos enquanto a aba está
 * visível. O selo "Ao vivo" indica isso; a idade do dado vem do coletor.
 * Um único temporizador (sem re-renderizar a cada segundo); com a aba em
 * segundo plano ele para, e ao voltar atualiza se o dado já venceu.
 */
export function LiveRefresh({ every = 60 }: { every?: number }) {
  const router = useRouter();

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
