"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Moldura da ilustração do trem que pausa a animação quando ela sai da tela
 * (poupa bateria no celular) e a retoma quando volta.
 */
export function TrainArtStage({ className = "", children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) el.removeAttribute("data-paused");
      else el.setAttribute("data-paused", "");
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`ta-stage ${className}`} aria-hidden="true">
      {children}
    </div>
  );
}
