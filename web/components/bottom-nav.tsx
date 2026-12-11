"use client";

import { Home, List, Map, MapPin, Route } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Início", icon: Home, match: (p: string) => p === "/" },
  { href: "/rede", label: "Mapa", icon: Map, match: (p: string) => p.startsWith("/rede") },
  { href: "/rotas", label: "Rotas", icon: Route, match: (p: string) => p.startsWith("/rotas") },
  { href: "/#linhas", label: "Linhas", icon: List, match: (p: string) => p.startsWith("/linha") },
  { href: "/estacoes", label: "Estações", icon: MapPin, match: (p: string) => p.startsWith("/estac") },
];

/** Barra de navegação fixa no celular: as cinco telas principais ao alcance do polegar. */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Atalhos"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 lg:hidden print:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? "text-strong" : "text-ink-2 hover:text-ink"
                }`}
              >
                <Icon className={`size-5 ${active ? "text-brand-2" : ""}`} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
