"use client";

import { Bell, BellRing, Loader2 } from "lucide-react";
import { useState } from "react";
import { useAlerts } from "./alerts-provider";

/**
 * Liga/desliga o alerta por notificação de uma linha ou de uma rota salva.
 * `compact`: só o sino (lista de rotas salvas).
 */
export function AlertToggle({
  active,
  onToggle,
  label,
  compact = false,
}: {
  active: boolean;
  onToggle: () => Promise<void>;
  /** Para leitores de tela: "da Linha 3", "da rota Sé → Luz". */
  label: string;
  compact?: boolean;
}) {
  const { support, busy, error } = useAlerts();
  const [mine, setMine] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const click = async () => {
    setHint(null);
    if (!active && support === "ios-install") {
      setHint("No iPhone, os alertas só funcionam com o app instalado: toque em Compartilhar → Adicionar à Tela de Início, abra por lá e ative de novo.");
      return;
    }
    if (!active && support === "unsupported") {
      setHint("Este navegador não recebe notificações. No celular, use o Chrome (Android) ou o app instalado (iPhone).");
      return;
    }
    if (!active && support === "denied") {
      setHint("As notificações deste site estão bloqueadas. Libere nas configurações do navegador e tente de novo.");
      return;
    }
    setMine(true);
    await onToggle();
  };

  const Icon = busy && mine ? Loader2 : active ? BellRing : Bell;
  const text = active ? "Alertas ligados" : "Avisar se tiver problema";
  const message = hint ?? (mine ? error : null);

  return (
    <div className={compact ? "contents" : "space-y-1.5"}>
      <button
        type="button"
        onClick={click}
        disabled={busy}
        aria-pressed={active}
        aria-label={compact ? `${active ? "Desligar" : "Ligar"} alertas ${label}` : undefined}
        title={compact ? (active ? "Alertas ligados: toque para desligar" : "Receber alerta se alguma linha desta rota tiver problema") : undefined}
        className={
          compact
            ? `grid size-9 shrink-0 place-items-center rounded-full transition disabled:opacity-60 ${
                active ? "bg-brand text-white" : "text-ink-2 hover:bg-surface-2 hover:text-strong"
              }`
            : `inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition disabled:opacity-60 ${
                active ? "bg-brand text-white hover:bg-brand-2" : "border border-rule bg-surface text-ink hover:border-rule-strong hover:bg-surface-1"
              }`
        }
      >
        <Icon className={`size-4 ${busy && mine ? "animate-spin" : ""}`} aria-hidden="true" />
        {!compact && <span>{text}</span>}
      </button>
      {message && (
        <p role="status" className={`text-xs text-ink-2 ${compact ? "basis-full px-3 pb-1" : "max-w-xs"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
