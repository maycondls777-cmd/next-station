"use client";

import { AlertToggle } from "./alert-toggle";
import { useAlerts } from "./alerts-provider";

/** Botão "avisar se tiver problema" da página de uma linha com fonte oficial. */
export function LineAlert({ lineId }: { lineId: number }) {
  const a = useAlerts();
  return (
    <div className="space-y-1">
      <AlertToggle active={a.followsLine(lineId)} onToggle={() => a.toggleLine(lineId)} label={`da Linha ${lineId}`} />
      <p className="max-w-60 text-xs text-ink-2">
        Notificação neste aparelho quando a situação oficial entrar em falha ou normalizar.
      </p>
    </div>
  );
}
