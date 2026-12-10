import { formatAgo, formatDateTime } from "@/lib/format";
import type { CollectorHealth } from "@/lib/types";
import { StatusIcon } from "./icons";

const STALE_MS = 10 * 60_000;

/** Quando foi a última leitura boa, e alerta se o dado estiver velho. */
export function CollectorHealthNote({ health }: { health: CollectorHealth }) {
  if (!health.lastOkAt) {
    return <p className="text-sm text-ink-2">Ainda sem leituras do coletor.</p>;
  }
  const stale = new Date(health.checkedAt).getTime() - new Date(health.lastOkAt).getTime() > STALE_MS;
  if (stale) {
    return (
      <p className="inline-flex items-center gap-1.5 rounded-md border border-warning px-3 py-2 text-sm">
        <StatusIcon icon="question" className="size-4 text-warning" />
        Dados desatualizados: a última leitura foi {formatAgo(health.lastOkAt, health.checkedAt)} ({formatDateTime(health.lastOkAt)}). A
        situação abaixo pode não refletir o momento.
      </p>
    );
  }
  return (
    <div className="space-y-1 text-sm text-ink-2">
      <p>Última leitura {formatAgo(health.lastOkAt, health.checkedAt)} · nova leitura a cada 2 min</p>
      {health.lastRunOk && health.lastError ? (
        // Leitura parcial: uma das fontes não respondeu; as linhas dela ficam sem leitura.
        <p className="inline-flex items-center gap-1.5">
          <StatusIcon icon="question" className="size-4 text-warning" />
          Leitura parcial: uma das fontes não respondeu ({health.lastError}).
        </p>
      ) : null}
    </div>
  );
}
