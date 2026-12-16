"use client";

import { Star, X } from "lucide-react";
import { useEffect, useState } from "react";
import { CONSENT_EVENT, readConsent, saveConsent, sendRating, type Consent } from "@/lib/consent";
import { claimSlot, releaseSlot } from "@/lib/prompt-slot";
import { LAST_PROMPT_KEY, readNumber, shouldPrompt, USED_KEY, writeNumber } from "@/lib/feedback-prompt";

const TICK_MS = 15_000;
type Step = "nota" | "obrigado";

/** Pedido de avaliação: aparece depois de 5 minutos de uso, no máximo a cada 5 dias. */
export function PrivacyNotice() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("nota");
  const [score, setScore] = useState(0);
  const [hover, setHover] = useState(0);

  useEffect(() => {
    let last = Date.now();
    const tick = () => {
      const now = Date.now();
      const visible = document.visibilityState === "visible";
      // Intervalos longos (aba suspensa, computador dormindo) não contam.
      const delta = visible ? Math.min(now - last, TICK_MS * 2) : 0;
      last = now;
      const used = (readNumber(USED_KEY) ?? 0) + delta;
      if (shouldPrompt(used, readNumber(LAST_PROMPT_KEY), now) && claimSlot("avaliacao")) {
        writeNumber(LAST_PROMPT_KEY, now);
        writeNumber(USED_KEY, 0);
        setStep("nota");
        setScore(0);
        setOpen(true);
      } else {
        writeNumber(USED_KEY, used);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") last = Date.now();
      else tick();
    };
    const id = window.setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Depois da nota: agradece e fecha sozinho.
  useEffect(() => {
    if (!open || step !== "obrigado") return;
    const id = window.setTimeout(() => setOpen(false), 2500);
    return () => window.clearTimeout(id);
  }, [open, step]);

  useEffect(() => {
    if (!open) releaseSlot("avaliacao");
  }, [open]);

  if (!open) return null;

  const rate = (value: 1 | 2 | 3 | 4 | 5) => {
    setScore(value);
    sendRating(value);
    setStep("obrigado");
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="avaliacao-titulo"
      className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-rule bg-surface-1/95 p-4 text-sm text-ink shadow-2xl backdrop-blur-md lg:inset-x-auto lg:bottom-4 lg:right-4"
    >
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Fechar"
        className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
      >
        <X className="size-4" aria-hidden="true" />
      </button>

      {step === "nota" ? (
        <div className="space-y-3 pr-6">
          <div>
            <p id="avaliacao-titulo" className="font-semibold text-ink">
              Como está sendo o Nextsampa?
            </p>
            <p className="mt-0.5 text-ink-2">Sua nota ajuda a melhorar o site. Leva um segundo.</p>
          </div>
          <div className="flex gap-1" role="group" aria-label="Nota de 1 a 5" onMouseLeave={() => setHover(0)}>
            {([1, 2, 3, 4, 5] as const).map((n) => {
              const lit = n <= (hover || score);
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => rate(n)}
                  onMouseEnter={() => setHover(n)}
                  onFocus={() => setHover(n)}
                  onBlur={() => setHover(0)}
                  aria-label={`Nota ${n} de 5`}
                  className="grid size-10 place-items-center rounded-lg hover:bg-surface-2"
                >
                  <Star
                    className={`size-6 transition-colors ${lit ? "fill-[#ffc531] text-[#ffc531]" : "text-ink-2/60"}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline"
          >
            Agora não
          </button>
        </div>
      ) : (
        <div className="space-y-3 pr-6" aria-live="polite">
          <p id="avaliacao-titulo" className="flex items-center gap-2 font-semibold text-ink">
            <Star className="size-4 fill-[#ffc531] text-[#ffc531]" aria-hidden="true" />
            Obrigado pela nota!
          </p>
        </div>
      )}
    </div>
  );
}

/** Botões de escolha da página /privacidade. */
export function ConsentButtons({ showCurrent = false, onChoose }: { showCurrent?: boolean; onChoose?: () => void }) {
  const [current, setCurrent] = useState<Consent | null>(null);
  useEffect(() => {
    const update = () => setCurrent(readConsent());
    update();
    window.addEventListener(CONSENT_EVENT, update);
    return () => window.removeEventListener(CONSENT_EVENT, update);
  }, []);

  const choose = (value: Consent) => {
    saveConsent(value);
    onChoose?.();
  };

  return (
    <div className="space-y-2">
      {showCurrent && (
        <p className="text-sm text-ink-2" aria-live="polite">
          Sua escolha neste aparelho:{" "}
          <span className="font-medium text-ink">
            {current === "recusado" ? "suas visitas não são contadas" : "suas visitas entram na contagem anônima"}
          </span>
          .
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => choose("aceito")}
          aria-pressed={showCurrent ? current !== "recusado" : undefined}
          className="h-9 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-2"
        >
          Contar minhas visitas
        </button>
        <button
          type="button"
          onClick={() => choose("recusado")}
          aria-pressed={showCurrent ? current === "recusado" : undefined}
          className="h-9 rounded-lg border border-rule px-4 text-sm font-medium text-ink hover:bg-surface-2"
        >
          Não contar minhas visitas
        </button>
      </div>
    </div>
  );
}
