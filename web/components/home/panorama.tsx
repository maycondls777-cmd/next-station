import Link from "next/link";
import { formatPercent } from "@/lib/format";
import type { Availability } from "@/lib/types";

/**
 * Panorama das últimas 24 h: parcela do tempo de serviço sem falha, por linha
 * monitorada e no total. Só conta tempo com leitura.
 */
export function Panorama({ availability, colors }: { availability: Availability[]; colors: Record<number, string> }) {
  const rows = availability
    .filter((a) => a.service_seconds > 0)
    .map((a) => ({ ...a, ratio: (a.service_seconds - a.disrupted_seconds) / a.service_seconds }))
    .sort((a, b) => a.line_id - b.line_id);
  const service = rows.reduce((s, r) => s + r.service_seconds, 0);
  const ok = rows.reduce((s, r) => s + r.service_seconds - r.disrupted_seconds, 0);

  return (
    <section className="card p-4" aria-labelledby="panorama-titulo">
      <h2 id="panorama-titulo" className="text-base font-semibold text-strong">
        Panorama da rede
      </h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">Ainda sem leituras suficientes nas últimas 24 horas.</p>
      ) : (
        <>
          <p className="mt-3">
            <span className="text-4xl font-semibold tracking-[-0.04em] tabular-nums text-strong">{formatPercent(ok / service)}</span>
            <span className="mt-1 block text-sm text-ink-2">do tempo sem falhas nas últimas 24 h</span>
          </p>
          <ul className="mt-3 space-y-1.5">
            {rows.map((r) => (
              <li key={r.line_id}>
                <Link href={`/linha/${r.line_id}`} className="grid grid-cols-[2.5rem_minmax(0,1fr)_3.25rem] items-center gap-2 text-xs">
                  <span className="font-mono text-ink-2">L{r.line_id}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <span className="block h-full rounded-full" style={{ width: `${r.ratio * 100}%`, backgroundColor: colors[r.line_id] }} />
                  </span>
                  <span className="text-right font-mono tabular-nums text-ink">{formatPercent(r.ratio)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-ink-2">
            Linhas com situação oficial. Conta só o tempo em serviço com leitura; “operação encerrada” fica de fora.
          </p>
        </>
      )}
    </section>
  );
}
