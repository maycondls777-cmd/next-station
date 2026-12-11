import { ChevronRight } from "lucide-react";
import { FollowedLines } from "@/components/alerts/followed-lines";
import Link from "next/link";
import { StatusPill } from "@/components/status";
import { LineBadge } from "@/components/status";
import { usefulDetail } from "@/lib/status";
import type { CurrentLine } from "@/lib/types";

/** Ocorrências em andamento nas linhas com fonte oficial. */
export function AlertsCard({ lines }: { lines: CurrentLine[] }) {
  const active = lines.filter((l) => l.is_disruption && !l.is_stale);
  const stale = lines.filter((l) => l.is_stale);
  return (
    <section id="alertas" className="card scroll-mt-20 p-4" aria-labelledby="alertas-titulo">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="alertas-titulo" className="text-base font-semibold text-strong">
          Alertas da rede
        </h2>
        <Link href="/ocorrencias" className="text-xs font-medium text-brand-2 hover:underline">
          Histórico
        </Link>
      </div>
      <FollowedLines lines={lines} />
      {active.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">Nenhuma ocorrência nas {lines.length - stale.length} linhas com leitura agora.</p>
      ) : (
        <ul className="mt-2 divide-y divide-rule">
          {active.map((l) => (
            <li key={l.line_id}>
              <Link href={`/linha/${l.line_id}`} className="flex items-start gap-3 py-2.5">
                <LineBadge id={l.line_id} color={l.color_hex} size="sm" />
                <span className="min-w-0 flex-1">
                  <StatusPill status={l.status} />
                  {usefulDetail(l.detail_text, l.status_text) && (
                    <span className="mt-0.5 line-clamp-2 block text-xs text-ink-2">{usefulDetail(l.detail_text, l.status_text)}</span>
                  )}
                </span>
                <ChevronRight className="mt-1 size-4 shrink-0 text-ink-2" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {stale.length > 0 && (
        <p className="mt-2 text-xs text-ink-2">Sem leitura recente: {stale.map((l) => `linha ${l.line_id}`).join(", ")}.</p>
      )}
    </section>
  );
}
