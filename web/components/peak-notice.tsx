"use client";

import { Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { peakAt, type PeakInfo } from "@/lib/peak";

/** Recalcula a cada minuto; no servidor não renderiza (depende do relógio). */
function usePeak(): PeakInfo | null {
  const [info, setInfo] = useState<PeakInfo | null>(null);
  useEffect(() => {
    const update = () => setInfo(peakAt(new Date()));
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return info;
}

const STYLE: Record<PeakInfo["level"], string> = {
  intense: "border-serious/60 bg-serious/10 text-white",
  peak: "border-warning/60 bg-warning/10 text-white",
  moderate: "border-warning/40 bg-warning/5 text-ink",
  off: "border-rule text-ink-2",
};
const ICON: Record<PeakInfo["level"], string> = {
  intense: "text-serious",
  peak: "text-warning",
  moderate: "text-warning",
  off: "text-ink-2",
};

/**
 * Destaque do horário de pico típico de São Paulo. Em pico: faixa colorida
 * com o que esperar; fora dele: uma linha discreta com o próximo pico.
 */
export function PeakNotice({ variant = "card" }: { variant?: "card" | "planner" }) {
  const info = usePeak();
  if (!info) return <div className={variant === "card" ? "h-[52px]" : "hidden"} aria-hidden="true" />;
  const inPeak = info.level !== "off";
  if (variant === "planner" && !inPeak) return null;

  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${STYLE[info.level]}`}
    >
      <Clock className={`mt-0.5 size-4 shrink-0 ${ICON[info.level]}`} aria-hidden="true" />
      <div className="min-w-0">
        {inPeak ? (
          <>
            <p className="font-semibold">
              {info.level === "moderate" ? info.label : `Horário de pico agora · ${info.window}`}
            </p>
            <p className="mt-0.5 text-xs leading-snug text-ink-2">
              {variant === "planner"
                ? "Espere trens mais cheios e baldeações mais demoradas que o tempo estimado."
                : info.level === "intense"
                  ? `${info.label}: trens lotados e filas nas estações de baldeação.`
                  : "Trens e estações de baldeação mais cheios que o normal."}
            </p>
          </>
        ) : (
          <p>
            {info.label}
            {info.next && (
              <span className="text-ink-2">
                {" "}
                · próximo pico {info.next.day} {info.next.window}
              </span>
            )}
          </p>
        )}
        {variant === "card" && <p className="mt-0.5 text-[11px] text-ink-2">Padrão típico de dias úteis, não é medição ao vivo.</p>}
      </div>
    </div>
  );
}
