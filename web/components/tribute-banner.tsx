"use client";

import { Ribbon, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { TRIBUTE, TRIBUTE_DISMISS_KEY, tributeActive } from "@/lib/tribute";

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  const id = window.setInterval(cb, 60_000);
  return () => {
    listeners.delete(cb);
    window.clearInterval(id);
  };
}

function dismissed(): boolean {
  try {
    return localStorage.getItem(TRIBUTE_DISMISS_KEY) === TRIBUTE.id;
  } catch {
    return false;
  }
}

/** true enquanto a mensagem vale e a pessoa não a fechou. No servidor, false. */
function visibleSnapshot(): boolean {
  return tributeActive(Date.now()) && !dismissed();
}

/**
 * Faixa sóbria de pesar no topo do site, por 48 h. Some sozinha no fim do
 * prazo; quem quiser pode fechar (fica guardado neste aparelho).
 */
export function TributeBanner() {
  const visible = useSyncExternalStore(subscribe, visibleSnapshot, () => false);
  if (!visible) return null;

  function close() {
    try {
      localStorage.setItem(TRIBUTE_DISMISS_KEY, TRIBUTE.id);
    } catch {}
    listeners.forEach((cb) => cb());
  }

  return (
    <section aria-labelledby="tributo-titulo" className="border-b border-white/10 bg-[#07080c] text-ink-2">
      <div className="mx-auto flex max-w-[1600px] items-start gap-3 px-4 py-3 sm:items-center">
        <Ribbon className="mt-0.5 size-5 shrink-0 text-white/70 sm:mt-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-[13px] leading-relaxed sm:text-sm">
          <strong id="tributo-titulo" className="font-semibold text-strong">
            {TRIBUTE.title}.
          </strong>{" "}
          {TRIBUTE.text} <span className="text-ink-2/80">{TRIBUTE.care}</span>{" "}
          <span className="text-xs text-ink-2/60">{TRIBUTE.source}</span>
        </p>
        <button
          type="button"
          onClick={close}
          aria-label="Fechar mensagem"
          className="-m-1 shrink-0 rounded-md p-1 text-ink-2/70 transition hover:text-strong focus-visible:outline-2 focus-visible:outline-focus"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
