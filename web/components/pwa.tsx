"use client";

import { Download } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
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

type Platform = "ios" | "outro";

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

const noSubscribe = () => () => {};
// No servidor, finge que já está instalado: o botão só aparece no navegador.
const envSnapshot = (): Platform | "app" => (isStandalone() ? "app" : detectPlatform());
const envServer = (): Platform | "app" => "app";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/.test(ua) || iPadOs ? "ios" : "outro";
}

/**
 * "Instalar app": usa a instalação do navegador quando ele oferece; senão
 * mostra como instalar pelo menu (iPhone/iPad e navegadores sem o aviso).
 * Some quando o site já está aberto como app.
 */
export function InstallButton() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [justInstalled, setJustInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  const env = useSyncExternalStore(noSubscribe, envSnapshot, envServer);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setPrompt(null);
      setJustInstalled(true);
      trackEvent("app_instalado");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (env === "app" || justInstalled) return null;
  const platform = env;

  const onClick = async () => {
    trackEvent("instalar_toque");
    if (!prompt) {
      setHelp((v) => !v);
      return;
    }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") trackEvent("instalar_aceito");
    setPrompt(null);
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={onClick}
        aria-expanded={prompt ? undefined : help}
        aria-controls={prompt ? undefined : "instalar-ajuda"}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-rule px-3 text-sm font-medium text-ink hover:bg-surface-2"
      >
        <Download className="size-4" aria-hidden="true" />
        Instalar app
      </button>
      {help && !prompt && (
        <p id="instalar-ajuda" className="max-w-xs rounded-lg border border-rule bg-surface-2/60 p-3 text-xs leading-relaxed text-ink-2">
          {platform === "ios" ? (
            <>
              No Safari, toque em <span className="font-medium text-ink">Compartilhar</span> e depois em{" "}
              <span className="font-medium text-ink">Adicionar à Tela de Início</span>.
            </>
          ) : (
            <>
              Abra o menu do navegador e escolha <span className="font-medium text-ink">Instalar app</span> ou{" "}
              <span className="font-medium text-ink">Adicionar à tela inicial</span>.
            </>
          )}
        </p>
      )}
    </div>
  );
}
