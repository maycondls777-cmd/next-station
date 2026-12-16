"use client";

import { Check, Copy, Download, EllipsisVertical, Share, SquarePlus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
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

type Platform = "ios" | "ios-outro" | "app-social" | "outro";

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

const noSubscribe = () => () => {};

/** Chrome no Android: diz se o próprio app (ver related_applications no manifest) já está instalado. */
async function hasInstalledApp(): Promise<boolean> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
  if (!nav.getInstalledRelatedApps) return false;
  try {
    return (await nav.getInstalledRelatedApps()).length > 0;
  } catch {
    return false;
  }
}

// O aviso de instalação chega uma vez só, no carregamento: guardado aqui para
// que o botão do rodapé e o do menu (que monta depois) usem o mesmo.
let deferred: InstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installedNow = true;
    trackEvent("app_instalado");
    emit();
  });
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const promptSnapshot = () => deferred;
const promptServer = () => null;
const installedSnapshot = () => installedNow;
const installedServer = () => false;
// No servidor, finge que já está instalado: o botão só aparece no navegador.
const envSnapshot = (): Platform | "app" => (isStandalone() ? "app" : detectPlatform());
const envServer = (): Platform | "app" => "app";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // Navegadores embutidos (Instagram, Facebook, LinkedIn, TikTok) não instalam apps.
  if (/Instagram|FBAN|FBAV|LinkedInApp|TikTok|musical_ly|Line\//.test(ua)) return "app-social";
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || iPadOs) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? "ios-outro" : "ios";
  return "outro";
}

/**
 * "Instalar app": usa a instalação do navegador quando ele oferece; senão
 * mostra como instalar pelo menu (iPhone/iPad e navegadores sem o aviso).
 * Some quando o site já está aberto como app.
 */
export function InstallButton({ helpId = "instalar-ajuda" }: { helpId?: string }) {
  const prompt = useSyncExternalStore(subscribe, promptSnapshot, promptServer);
  const justInstalled = useSyncExternalStore(subscribe, installedSnapshot, installedServer);
  const [help, setHelp] = useState(false);
  const [alreadyInstalled, setAlreadyInstalled] = useState(false);
  const closeHelp = useCallback(() => setHelp(false), []);
  const env = useSyncExternalStore(noSubscribe, envSnapshot, envServer);

  if (env === "app" || justInstalled) return null;
  const platform = env;

  const onClick = async () => {
    trackEvent("instalar_toque");
    if (!prompt) {
      setAlreadyInstalled(await hasInstalledApp());
      setHelp((v) => !v);
      return;
    }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") trackEvent("instalar_aceito");
    deferred = null;
    emit();
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={onClick}
        aria-expanded={prompt ? undefined : help}
        aria-controls={prompt ? undefined : helpId}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-rule px-3 text-sm font-medium text-ink hover:bg-surface-2"
      >
        <Download className="size-4" aria-hidden="true" />
        Instalar app
      </button>
      {help && !prompt && <InstallGuide id={helpId} platform={alreadyInstalled ? "instalado" : platform} onClose={closeHelp} />}
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-semibold text-white">{n}</span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

function Key({ icon: Icon, children }: { icon: typeof Share; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rule bg-surface-1 px-1.5 py-0.5 font-medium text-ink">
      <Icon className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}

/** Passo a passo de instalação quando o navegador não instala sozinho. */
function InstallGuide({ id, platform, onClose }: { id: string; platform: Platform | "instalado"; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + "/");
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Portal no body: o cabeçalho tem desfoque de fundo, que prenderia o "fixed" a ele.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center" onClick={onClose}>
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-titulo`}
      onClick={(e) => e.stopPropagation()}
      className="relative w-full max-w-sm rounded-2xl border border-rule bg-surface-1 p-5 text-sm leading-relaxed text-ink-2 shadow-2xl"
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label="Fechar instruções"
        className="absolute right-2 top-2 grid size-9 place-items-center rounded-lg hover:bg-surface-2 hover:text-ink"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
      <p id={`${id}-titulo`} className="mb-4 pr-8 text-base font-semibold text-ink">
        {platform === "app-social"
          ? "Abra no navegador para instalar"
          : platform === "instalado"
            ? "O Nextsampa já está instalado"
            : "Instale em 3 toques"}
      </p>
      {platform === "instalado" ? (
        <p>
          Procure o ícone do <strong className="text-ink">Nextsampa</strong> na tela inicial ou na lista de apps do celular. Pelo
          app, ele abre em tela cheia, sem a barra do navegador.
        </p>
      ) : platform === "app-social" ? (
        <div className="space-y-3">
          <p>Dentro do Instagram, Facebook ou LinkedIn não dá para instalar apps. Abra o Nextsampa no Safari ou no Chrome:</p>
          <ol className="space-y-2.5">
            <Step n={1}>
              Toque em <Key icon={EllipsisVertical}>menu</Key> no canto da tela e escolha <strong className="text-ink">Abrir no navegador</strong>.
            </Step>
            <Step n={2}>Lá, toque de novo em &ldquo;Instalar app&rdquo;.</Step>
          </ol>
          <button
            type="button"
            onClick={copy}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-2"
          >
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? "Link copiado" : "Copiar link do site"}
          </button>
        </div>
      ) : platform === "ios" || platform === "ios-outro" ? (
        <ol className="space-y-2.5">
          <Step n={1}>
            Toque em <Key icon={Share}>Compartilhar</Key>{" "}
            {platform === "ios" ? "na barra do Safari (embaixo ou em cima)." : "na barra do navegador."}
          </Step>
          <Step n={2}>
            Role a lista e toque em <Key icon={SquarePlus}>Adicionar à Tela de Início</Key>.
          </Step>
          <Step n={3}>
            Toque em <strong className="text-ink">Adicionar</strong>. O ícone do Nextsampa aparece na sua tela inicial.
          </Step>
        </ol>
      ) : (
        <ol className="space-y-2.5">
          <Step n={1}>
            Toque em <Key icon={EllipsisVertical}>menu</Key> do navegador, no canto da tela.
          </Step>
          <Step n={2}>
            Escolha <strong className="text-ink">Instalar app</strong> ou <strong className="text-ink">Adicionar à tela inicial</strong>.
            Se aparecer <strong className="text-ink">Abrir app</strong>, ele já está instalado.
          </Step>
          <Step n={3}>Confirme. O Nextsampa abre como app, sem barra do navegador.</Step>
        </ol>
      )}
    </div>
    </div>,
    document.body,
  );
}
