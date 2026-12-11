"use client";

import { Bug, Copy, Mail, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { REPORT_EMAIL } from "@/lib/contact";

// Botão discreto "reportar problema". Não há servidor de e-mail: o envio abre
// o aplicativo de e-mail da pessoa com a mensagem pronta para a Next Mood
// Byte. Se não houver aplicativo, dá para copiar o texto e o endereço.

const KINDS = [
  { value: "erro", label: "Algo não funciona" },
  { value: "informacao", label: "Informação errada" },
  { value: "sugestao", label: "Sugestão" },
] as const;

const MAX = 2000;

export function buildReport(input: { kind: string; text: string; page: string; tech: string | null; when: Date }) {
  const label = KINDS.find((k) => k.value === input.kind)?.label ?? "Problema";
  const subject = `[Nextsampa] ${label}: ${input.text.trim().split("\n")[0].slice(0, 60)}`;
  const lines = [
    input.text.trim(),
    "",
    "—",
    `Tipo: ${label}`,
    `Página: ${input.page}`,
    `Quando: ${input.when.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
  ];
  if (input.tech) lines.push(`Aparelho: ${input.tech}`);
  return { subject, body: lines.join("\n") };
}

export function ReportProblemButton() {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const [kind, setKind] = useState<string>("erro");
  const [text, setText] = useState("");
  const [tech, setTech] = useState(true);
  const [copied, setCopied] = useState(false);

  const report = () =>
    buildReport({
      kind,
      text,
      page: typeof window !== "undefined" ? window.location.origin + pathname : pathname,
      tech: tech ? `${navigator.userAgent} · tela ${window.innerWidth}×${window.innerHeight}` : null,
      when: new Date(),
    });
  const mailto = () => {
    const r = report();
    return `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(r.subject)}&body=${encodeURIComponent(r.body)}`;
  };
  const ready = text.trim().length >= 5;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setCopied(false);
          ref.current?.showModal();
        }}
        className="group fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3 z-40 lg:bottom-4 lg:right-4 inline-flex h-10 items-center gap-1.5 rounded-full border border-[#4d8dff]/30 bg-[#0b1838]/95 px-3 text-xs font-medium text-[#dbe6ff] shadow-[0_10px_24px_-10px_rgb(0_0_0/0.7),0_0_0_1px_rgb(255_255_255/0.04)_inset] backdrop-blur transition hover:-translate-y-0.5 hover:border-[#4d8dff]/70 hover:text-white focus-visible:border-[#4d8dff] print:hidden"
        aria-label="Reportar um problema"
        title="Reportar um problema"
      >
        <Bug className="size-4 text-[#7fb0ff]" aria-hidden="true" />
        <span className="hidden sm:group-hover:inline sm:group-focus-visible:inline">Reportar problema</span>
      </button>

      <dialog
        ref={ref}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-rule bg-surface-1 p-0 text-ink backdrop:bg-black/60"
        aria-labelledby="reportar-titulo"
        onClose={() => setCopied(false)}
      >
        <form
          method="dialog"
          className="space-y-4 p-5"
          onSubmit={(e) => {
            if (!ready) e.preventDefault();
          }}
        >
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 id="reportar-titulo" className="text-lg font-semibold text-strong">
                Reportar um problema
              </h2>
              <p className="mt-0.5 text-sm text-ink-2">Viu um erro, algo quebrado ou uma informação errada? Conte para a gente.</p>
            </div>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="grid size-8 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2"
              aria-label="Fechar"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-medium text-strong">O que aconteceu?</legend>
            {KINDS.map((k) => (
              <label
                key={k.value}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition has-focus-visible:ring-2 has-focus-visible:ring-brand-2 ${
                  kind === k.value ? "border-brand-2 bg-surface-2 text-strong" : "border-rule text-ink-2 hover:bg-surface-2"
                }`}
              >
                <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
                {k.label}
              </label>
            ))}
          </fieldset>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-strong">Descreva</span>
            <textarea
              name="descricao"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MAX))}
              rows={5}
              required
              placeholder="Ex.: no planejador, a rota de Tatuapé para Luz não aparece…"
              className="w-full resize-y rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-2/70 focus:outline-none focus-visible:border-brand-2 focus-visible:ring-2 focus-visible:ring-brand-2/40"
            />
            <span className="mt-1 block text-right text-[11px] text-ink-2">
              {text.length}/{MAX}
            </span>
          </label>

          <label className="flex items-start gap-2 text-sm text-ink-2">
            <input type="checkbox" checked={tech} onChange={(e) => setTech(e.target.checked)} className="mt-0.5 accent-brand-2" />
            <span>Incluir a página atual e o tipo de aparelho e navegador (ajuda a achar o erro). Nada de localização.</span>
          </label>

          <div className="space-y-2 border-t border-rule pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {ready ? (
                <a
                  href={mailto()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                >
                  <Mail className="size-4" aria-hidden="true" />
                  Enviar por e-mail
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-lg bg-surface-2 px-4 text-sm font-semibold text-ink-2"
                >
                  <Mail className="size-4" aria-hidden="true" />
                  Enviar por e-mail
                </button>
              )}
              <button
                type="button"
                disabled={!ready}
                onClick={async () => {
                  const r = report();
                  try {
                    await navigator.clipboard.writeText(`Para: ${REPORT_EMAIL}\nAssunto: ${r.subject}\n\n${r.body}`);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-rule px-3 text-sm text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2"
              >
                <Copy className="size-4" aria-hidden="true" />
                {copied ? "Copiado" : "Copiar texto"}
              </button>
            </div>
            <p className="text-xs text-ink-2" aria-live="polite">
              Abre o seu aplicativo de e-mail com a mensagem pronta para <span className="text-ink">{REPORT_EMAIL}</span>. Sem
              aplicativo de e-mail? Copie o texto e envie para esse endereço.
            </p>
          </div>
        </form>
      </dialog>
    </>
  );
}
