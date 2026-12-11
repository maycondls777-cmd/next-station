import { Map as MapIcon, MapPinned, Route, Ticket, TrainFront, TriangleAlert, type LucideIcon } from "lucide-react";
import { GlowCard } from "@/components/ui/glow-card";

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
    <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_auto] 2xl:items-center">
      <nav aria-label="Atalhos">
        <ul className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6">
          {LINKS.map(({ href, label, sub, Icon, primary }) => (
            <li key={href} className="w-[10.5rem] shrink-0 snap-start sm:w-auto">
              <GlowCard href={href} title={label} sub={sub} Icon={Icon} tone={primary ? "brand" : "navy"} className="h-full" />
            </li>
          ))}
        </ul>
      </nav>
      <p className="flex gap-x-4 text-sm text-ink-2 2xl:flex-col 2xl:border-l 2xl:border-white/10 2xl:pl-5 2xl:leading-relaxed">
        <span><span className="font-semibold tabular-nums text-strong">{stats.lines}</span> linhas</span>
        <span><span className="font-semibold tabular-nums text-strong">{stats.stations}</span> estações</span>
        <span><span className="font-semibold tabular-nums text-strong">{stats.interchanges}</span> integrações</span>
      </p>
    </div>
  );
}
