import type { UsageEvent } from "@/lib/usage-events";

// Escolha da pessoa sobre a contagem anônima de uso (aviso de privacidade).
// Guardada só no navegador; sem escolha ou com "recusado", nada é enviado.

export const CONSENT_KEY = "nextsampa:privacidade";
export const CONSENT_EVENT = "nextsampa:privacidade";
export type Consent = "aceito" | "recusado";

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "aceito" || v === "recusado" ? v : null;
  } catch {
    return null;
  }
}

export function saveConsent(value: Consent) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Modo privado sem armazenamento: vale só nesta página.
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

/** Só no site publicado e com aceite; respeita Do Not Track e Global Privacy Control. */
export function canTrack(): boolean {
  if (!isLiveSite()) return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return false;
  return readConsent() === "aceito";
}

function isLiveSite(): boolean {
  return typeof window !== "undefined" && /(^|\.)nextsampa\.online$/.test(window.location.hostname);
}

/** Conta um evento (só totais por dia), se a pessoa aceitou. */
export function trackEvent(name: UsageEvent) {
  if (!canTrack()) return;
  postEvent(name);
}

/** Nota dada de propósito pela pessoa: enviada mesmo sem aceite da contagem (só soma o total do dia). */
export function sendRating(score: 1 | 2 | 3 | 4 | 5) {
  if (!isLiveSite()) return;
  postEvent(`nota_${score}`);
}

function postEvent(name: UsageEvent) {
  fetch("/api/event", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
    keepalive: true,
  }).catch(() => {});
}
