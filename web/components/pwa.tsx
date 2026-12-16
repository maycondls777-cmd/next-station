"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/consent";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Registra o service worker (só em produção). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

/** "Instalar app": aparece só quando o navegador oferece a instalação. */
export function InstallButton() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setPrompt(null);
      trackEvent("app_instalado");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  if (!prompt) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        trackEvent("instalar_toque");
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice.outcome === "accepted") trackEvent("instalar_aceito");
        setPrompt(null);
      }}
      className="inline-flex h-9 items-center gap-2 rounded-lg border border-rule px-3 text-sm font-medium text-ink hover:bg-surface-2"
    >
      <Download className="size-4" aria-hidden="true" />
      Instalar app
    </button>
  );
}
