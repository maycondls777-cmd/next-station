"use client";

import { Check, Copy, Heart, MapPinned, Radio, Route, ShieldCheck, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Boas-vindas no primeiro acesso (o que é o Nextsampa e pedido de apoio) e o
// botão "Apoiar", que abre a mesma área de doação por Pix a qualquer momento.
// A chave é copiada para a área de transferência; o pagamento acontece no app
// do banco da pessoa, o site não processa nada.

export const PIX_KEY = "bef7de5d-bc94-4d59-a771-263e82f2d568";
export const SEEN_KEY = "nextsampa:boas-vindas";

const PIX_STEPS = ["Copie a chave", "No app do banco, vá em Pix › Pagar com chave", "Cole, confira o destinatário e escolha o valor"];

export function PixBox({ onCopied, compact = false }: { onCopied?: () => void; compact?: boolean } = {}) {
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PIX_KEY);
      setCopied(true);
      onCopied?.();
    } catch {
      // sem acesso à área de transferência: mostra a chave para copiar à mão
      setShown(true);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-rule bg-surface/60">
      {!compact && (
      <div className="flex items-start gap-3 p-4">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#ff7a92] to-[#e0466a] text-white shadow-[0_8px_18px_-10px_#ff5c7c]"
          aria-hidden="true"
        >
          <Heart className="size-[18px] fill-white/25" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-strong">Ajude a manter o Nextsampa no ar</p>
          <p className="mt-0.5 text-sm text-ink-2">
            É gratuito e sem anúncios, mas servidor e domínio custam todo mês. Qualquer valor ajuda.
          </p>
        </div>
      </div>
      )}

      <div className={`space-y-3 bg-surface-1/40 p-4 ${compact ? "" : "border-t border-rule"}`}>
        <ol className="space-y-1.5">
          {PIX_STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-2.5 text-[13px] text-ink">
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums ${
                  copied && i === 0 ? "bg-good text-white" : "bg-surface-2 text-ink-2"
                }`}
                aria-hidden="true"
              >
                {copied && i === 0 ? <Check className="size-3" /> : i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={copy}
          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white transition ${
            copied ? "bg-good/90 hover:bg-good" : "bg-brand hover:bg-brand-2"
          } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1`}
        >
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {copied ? "Chave Pix copiada" : "Copiar chave Pix"}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-good" aria-hidden="true" />
            O pagamento é feito no app do seu banco.
          </span>
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            aria-expanded={shown}
            className="rounded-sm font-medium text-brand-2 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2"
          >
            {shown ? "Ocultar chave" : "Ver chave"}
          </button>
        </div>
        {shown && (
          <code className="block select-all break-all rounded-lg border border-rule bg-surface px-3 py-2 text-center font-mono text-[12px] text-ink">
            {PIX_KEY}
          </code>
        )}
        <p className="sr-only" aria-live="polite">
          {copied ? "Chave Pix copiada para a área de transferência." : ""}
        </p>
      </div>
    </div>
  );
}

export function Shell({
  dialogRef,
  labelledBy,
  onClose,
  width = "w-[min(32rem,calc(100%-2rem))]",
  children,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  labelledBy: string;
  onClose?: () => void;
  width?: string;
  children: React.ReactNode;
}) {
  return (
    <dialog
      ref={dialogRef}
      className={`m-auto max-h-[calc(100dvh-2rem)] ${width} overflow-y-auto overscroll-contain rounded-2xl border border-rule bg-surface-1 p-0 text-ink backdrop:bg-black/60 backdrop:backdrop-blur-sm`}
      aria-labelledby={labelledBy}
      onClose={onClose}
    >
      <div className="relative space-y-3.5 p-5">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2"
          aria-label="Fechar"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
        {children}
      </div>
    </dialog>
  );
}

const FEATURES = [
  { icon: Radio, text: "Situação oficial do Metrô, da Motiva e da TIC Trens, atualizada a cada 2 minutos." },
  { icon: Route, text: "Rotas com baldeações e horários, que dá para salvar e ver sem internet." },
  { icon: Users, text: "Relatos anônimos de lotação, feitos pelos passageiros." },
  { icon: MapPinned, text: "Mapa com todas as estações e as integrações." },
];

/** Aparece uma vez, no primeiro acesso. */
export function WelcomeDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let seen = true;
    try {
      seen = localStorage.getItem(SEEN_KEY) === "1";
    } catch {
      // sem storage: não insiste
    }
    if (!seen && !ref.current?.open) ref.current?.showModal();
  }, []);
  const remember = () => {
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // ignora
    }
  };

  return (
    <Shell dialogRef={ref} labelledBy="boas-vindas-titulo" onClose={remember}>
      <div className="pr-8">
        <p className="text-sm font-medium text-brand">Bem-vindo</p>
        <h2 id="boas-vindas-titulo" className="mt-1 text-xl font-bold tracking-tight text-strong">
          O que é o Nextsampa
        </h2>
        <p className="mt-1 text-sm text-ink-2">
          Um painel independente do Metrô e da CPTM de São Paulo, para você saber como a rede está antes de sair de casa.
        </p>
      </div>
      <ul className="space-y-2">
        {FEATURES.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-3 text-sm text-ink">
            <Icon className="mt-0.5 size-4 shrink-0 text-brand-2" aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-2">
        Não é canal oficial das operadoras: na dúvida, vale o aviso da estação.
      </p>
      <PixBox />
      <button
        type="button"
        onClick={() => ref.current?.close()}
        className="h-11 w-full rounded-lg border border-rule text-sm font-semibold text-strong transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2"
      >
        Começar a usar
      </button>
    </Shell>
  );
}

/** Botão discreto "Apoiar", acima do de reportar problema. */
export function DonateButton() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="group fixed bottom-[calc(7.75rem+env(safe-area-inset-bottom))] right-3 z-40 lg:bottom-[4.25rem] lg:right-4 inline-flex h-10 items-center gap-1.5 rounded-full border border-[#4d8dff]/30 bg-[#0b1838]/95 px-3 text-xs font-medium text-[#dbe6ff] shadow-[0_10px_24px_-10px_rgb(0_0_0/0.7),0_0_0_1px_rgb(255_255_255/0.04)_inset] backdrop-blur transition hover:-translate-y-0.5 hover:border-[#4d8dff]/70 hover:text-white focus-visible:border-[#4d8dff] print:hidden"
        aria-label="Apoiar o Nextsampa com Pix"
        title="Apoiar o Nextsampa"
      >
        <Heart className="size-4 fill-[#f0607a]/25 text-[#ff7a92]" aria-hidden="true" />
        <span className="hidden sm:group-hover:inline sm:group-focus-visible:inline">Apoiar</span>
      </button>
      <Shell dialogRef={ref} labelledBy="apoiar-titulo">
        <h2 id="apoiar-titulo" className="pr-8 text-lg font-semibold text-strong">
          Apoie o Nextsampa
        </h2>
        <PixBox />
      </Shell>
    </>
  );
}
