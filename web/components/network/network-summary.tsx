import { TrainFront } from "lucide-react";
import { TONE_BG } from "@/components/status";
import type { LiveLine } from "@/lib/network";
import { STATUS } from "@/lib/status";

/**
 * Cartão sobre o mapa da página inicial: o nome da rede e, como legenda, quantas
 * linhas estão em cada situação oficial agora (contagem real, não exemplo).
 */
export function NetworkSummary({ live, total }: { live: Record<number, LiveLine>; total: number }) {
  const counts = new Map<string, { label: string; tone: keyof typeof TONE_BG; n: number }>();
  let noRead = 0;
  for (const l of Object.values(live)) {
    if (l.isStale || !l.status) {
      noRead++;
      continue;
    }
    const s = STATUS[l.status];
    const cur = counts.get(l.status) ?? { label: s.label, tone: s.tone, n: 0 };
    cur.n++;
    counts.set(l.status, cur);
  }
  const rows = [...counts.values()].sort((a, b) => b.n - a.n);
  if (noRead) rows.push({ label: "Sem leitura", tone: "muted", n: noRead });
  const unmonitored = total - Object.keys(live).length;
  if (unmonitored > 0) rows.push({ label: "Sem fonte ao vivo", tone: "muted", n: unmonitored });

  return (
    <div className="pointer-events-none absolute left-3 top-14 z-10 hidden w-56 space-y-3 lg:block">
      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-surface-1/75 p-3 backdrop-blur-md backdrop-saturate-150">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-white/15 to-white/5 ring-1 ring-white/15">
          <TrainFront className="size-6 text-strong" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <p className="text-sm leading-tight">
          <span className="block font-semibold text-strong">Rede</span>
          <span className="block font-semibold text-strong">Metrô + CPTM</span>
          <span className="block text-ink-2">São Paulo</span>
        </p>
      </div>
      <ul className="space-y-1.5 rounded-xl border border-white/10 bg-surface-1/75 p-3 text-xs backdrop-blur-md backdrop-saturate-150" aria-label="Situação das linhas agora">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2">
            <span className={`size-2.5 shrink-0 rounded-full ${TONE_BG[r.tone]}`} aria-hidden="true" />
            <span className="flex-1 text-ink">{r.label}</span>
            <span className="font-semibold tabular-nums text-strong">{r.n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
