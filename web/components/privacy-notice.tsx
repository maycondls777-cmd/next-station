"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CONSENT_EVENT, readConsent, saveConsent, trackEvent, type Consent } from "@/lib/consent";

/** Aviso de privacidade: aparece até a pessoa escolher. Nada é contado antes do "Ok". */
export function PrivacyNotice() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const update = () => setOpen(readConsent() === null);
    update();
    window.addEventListener(CONSENT_EVENT, update);
    return () => window.removeEventListener(CONSENT_EVENT, update);
  }, []);

  if (!open) return null;
  return (
    <div
      role="region"
      aria-label="Aviso de privacidade"
      className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl rounded-2xl border border-rule bg-surface-1/95 p-4 text-sm text-ink shadow-2xl backdrop-blur-md lg:bottom-4"
    >
      <div className="flex gap-3">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-2" aria-hidden="true" />
        <div className="min-w-0 space-y-3">
          <p className="leading-relaxed text-ink-2">
            <span className="font-semibold text-ink">Privacidade.</span> Para saber quantas pessoas usam o Nextsampa, contamos
            visitas de forma anônima: sem cookies, sem guardar seu IP e sem seguir você entre dias.{" "}
            <Link href="/privacidade" className="font-medium text-brand-2 underline-offset-2 hover:underline">
              Política de privacidade
            </Link>
          </p>
          <ConsentButtons />
        </div>
      </div>
    </div>
  );
}

/** Botões de escolha; também usados na página /privacidade para mudar de ideia. */
export function ConsentButtons({ showCurrent = false }: { showCurrent?: boolean }) {
  const [current, setCurrent] = useState<Consent | null>(null);
  useEffect(() => {
    const update = () => setCurrent(readConsent());
    update();
    window.addEventListener(CONSENT_EVENT, update);
    return () => window.removeEventListener(CONSENT_EVENT, update);
  }, []);

  const choose = (value: Consent) => {
    saveConsent(value);
    if (value === "aceito") trackEvent("privacidade_aceita");
  };

  return (
    <div className="space-y-2">
      {showCurrent && (
        <p className="text-sm text-ink-2" aria-live="polite">
          Sua escolha neste aparelho:{" "}
          <span className="font-medium text-ink">
            {current === "aceito" ? "contagem anônima aceita" : current === "recusado" ? "contagem recusada" : "ainda não escolhida"}
          </span>
          .
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => choose("aceito")}
          aria-pressed={showCurrent ? current === "aceito" : undefined}
          className="h-9 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-2"
        >
          Ok, aceito
        </button>
        <button
          type="button"
          onClick={() => choose("recusado")}
          aria-pressed={showCurrent ? current === "recusado" : undefined}
          className="h-9 rounded-lg border border-rule px-4 text-sm font-medium text-ink hover:bg-surface-2"
        >
          Não, obrigado
        </button>
      </div>
    </div>
  );
}
