"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Recarrega os dados do servidor a cada `every` segundos enquanto a aba está
 * visível. O selo "Ao vivo" indica isso; a idade do dado vem do coletor.
 */
export function LiveRefresh({ every = 60 }: { every?: number }) {
  const router = useRouter();
  const [ago, setAgo] = useState(0);

  useEffect(() => {
    const tick = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setAgo((s) => s + 1);
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (ago < every) return;
    router.refresh();
    const reset = setTimeout(() => setAgo(0), 0);
    return () => clearTimeout(reset);
  }, [ago, every, router]);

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
