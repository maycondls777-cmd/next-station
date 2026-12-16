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
  if (typeof window === "undefined" || !/(^|\.)nextsampa\.online$/.test(window.location.hostname)) return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return false;
  return readConsent() === "aceito";
}

export type TrackedEvent = "instalar_toque" | "instalar_aceito" | "app_instalado" | "privacidade_aceita";

/** Conta um evento (só totais por dia), se a pessoa aceitou. */
export function trackEvent(name: TrackedEvent) {
  if (!canTrack()) return;
  fetch("/api/event", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
    keepalive: true,
  }).catch(() => {});
}
