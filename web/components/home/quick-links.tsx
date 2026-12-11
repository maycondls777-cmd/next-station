import { ChevronRight, Map as MapIcon, MapPinned, Route, Ticket, TrainFront, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";

// Atalhos do topo da página inicial: cada um leva a uma página que já existe.
const LINKS: { href: string; label: string; sub: string; Icon: LucideIcon; primary?: boolean }[] = [
  { href: "/#linhas", label: "Linhas", sub: "Status ao vivo", Icon: TrainFront, primary: true },
  { href: "/rede", label: "Mapa da Rede", sub: "Linhas e estações", Icon: MapIcon },
  { href: "/rotas", label: "Planejar rota", sub: "Melhor trajeto", Icon: Route },
  { href: "/ocorrencias", label: "Ocorrências", sub: "Histórico de falhas", Icon: TriangleAlert },
  { href: "/estacoes", label: "Estações", sub: "Linhas e integrações", Icon: MapPinned },
  { href: "/tarifas", label: "Tarifas", sub: "Valores e integração", Icon: Ticket },
];

export function QuickLinks({ stats }: { stats: { lines: number; stations: number; interchanges: number } }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
      <nav aria-label="Atalhos">
        <ul className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-6">
          {LINKS.map(({ href, label, sub, Icon, primary }) => (
            <li key={href} className="w-[11.5rem] shrink-0 snap-start sm:w-auto">
              <Link
                href={href}
                className={`group flex h-full items-center gap-3 rounded-xl border px-3.5 py-3 transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                  primary
                    ? "border-brand-2/60 bg-brand text-white shadow-[0_12px_30px_-12px_rgb(31_107_255/0.7)]"
                    : "border-white/10 bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.07]"
                }`}
              >
                <Icon className={`size-6 shrink-0 ${primary ? "text-white" : "text-strong"}`} strokeWidth={1.75} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-semibold ${primary ? "text-white" : "text-strong"}`}>{label}</span>
                  <span className={`block truncate text-xs ${primary ? "text-white/80" : "text-ink-2"}`}>{sub}</span>
                </span>
                {primary && <ChevronRight className="size-4 shrink-0 text-white/80" aria-hidden="true" />}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="flex gap-x-4 text-sm text-ink-2 xl:flex-col xl:border-l xl:border-white/10 xl:pl-5 xl:leading-relaxed">
        <span><span className="font-semibold tabular-nums text-strong">{stats.lines}</span> linhas</span>
        <span><span className="font-semibold tabular-nums text-strong">{stats.stations}</span> estações</span>
        <span><span className="font-semibold tabular-nums text-strong">{stats.interchanges}</span> integrações</span>
      </p>
    </div>
  );
}
