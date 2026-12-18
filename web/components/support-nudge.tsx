"use client";

import { Heart, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { trackEvent } from "@/lib/consent";
import { claimSlot, releaseSlot } from "@/lib/prompt-slot";
import { tributeActive } from "@/lib/tribute";
import { NUDGE_DELAY_MS, NUDGE_KEY, nudgeDue } from "@/lib/support-nudge";
import { PixBox, SEEN_KEY } from "./support";

const SLOT = "apoio";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // sem armazenamento: o lembrete só não volta a aparecer nesta aba
  }
}

/**
 * Lembrete discreto de apoio: um cartão pequeno no canto, a cada 48 h, depois
 * de 1 minuto na visita. Não cobre a tela e some com "Agora não".
 */
export function SupportNudge() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [thanks, setThanks] = useState(false);

  useEffect(() => {
    // Primeira visita: as boas-vindas já pedem apoio; conta 48 h a partir daqui.
    if (read(SEEN_KEY) !== "1" || read(NUDGE_KEY) === null) {
      if (read(NUDGE_KEY) === null) write(NUDGE_KEY, `visto:${Date.now()}`);
      return;
    }
    let visibleMs = 0;
    let last = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === "visible") visibleMs += Math.min(now - last, 10_000);
      last = now;
      if (visibleMs < NUDGE_DELAY_MS || !nudgeDue(read(NUDGE_KEY), now)) return;
      // Sem pedido de apoio enquanto a mensagem de pesar estiver no ar.
      if (tributeActive(now)) return;
      if (document.querySelector("dialog[open]") || !navigator.onLine || !claimSlot(SLOT)) return;
      write(NUDGE_KEY, `visto:${now}`);
      trackEvent("apoio_aviso");
      setOpen(true);
      window.clearInterval(id);
    }, 5_000);
    return () => window.clearInterval(id);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    releaseSlot(SLOT);
  }, []);

  useEffect(() => {
    if (!thanks) return;
    const id = window.setTimeout(close, 4000);
    return () => window.clearTimeout(id);
  }, [thanks, close]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="apoio-lembrete-titulo"
      className="nudge-in fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 mx-auto max-h-[calc(100dvh-6rem)] max-w-sm overflow-y-auto rounded-2xl border border-rule bg-surface-1/95 text-sm shadow-2xl backdrop-blur-md lg:inset-x-auto lg:bottom-4 lg:right-4"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Fechar"
        className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
      <div className="flex gap-3 p-4 pr-10">
        <span
          className="nudge-heart grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#ff7a92] to-[#e0466a] text-white"
          aria-hidden="true"
        >
          <Heart className="size-4 fill-white/30" />
        </span>
        <div className="min-w-0">
          <p id="apoio-lembrete-titulo" className="font-semibold text-strong">
            {thanks ? "Muito obrigado! 💙" : "Curtindo o Nextsampa?"}
          </p>
          <p className="mt-0.5 leading-relaxed text-ink-2">
            {thanks
              ? "Agora é só colar a chave no app do seu banco. Seu apoio mantém o site no ar."
              : "Ele é gratuito e sem anúncios. Um Pix de qualquer valor ajuda a pagar o servidor."}
          </p>
          {!expanded && !thanks && (
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setExpanded(true);
                  trackEvent("apoio_aberto");
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-sm font-semibold text-white hover:bg-brand-2"
              >
                <Heart className="size-4" aria-hidden="true" />
                Apoiar com Pix
              </button>
              <button type="button" onClick={close} className="text-sm font-medium text-ink-2 hover:text-ink">
                Agora não
              </button>
            </div>
          )}
        </div>
      </div>
      {expanded && !thanks && (
        <div className="border-t border-rule">
          <PixBox
            compact
            onCopied={() => {
              write(NUDGE_KEY, `pix:${Date.now()}`);
              trackEvent("pix_copiado");
              setThanks(true);
            }}
          />
        </div>
      )}
    </div>
  );
}
