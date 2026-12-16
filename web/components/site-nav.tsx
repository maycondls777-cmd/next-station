"use client";

import { Bell, Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { InstallButton } from "@/components/pwa";

const ITEMS = [
  { href: "/", label: "Início" },
  { href: "/rede", label: "Mapa da Rede" },
  { href: "/#linhas", label: "Linhas" },
  { href: "/ocorrencias", label: "Ocorrências" },
  { href: "/estacoes", label: "Estações" },
  { href: "/rotas", label: "Rotas" },
  { href: "/tarifas", label: "Tarifas" },
  { href: "/guia", label: "Guia" },
];

function isActive(pathname: string, href: string) {
  if (href.includes("#")) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Busca global: leva à lista de estações já filtrada. */
function StationSearch({ className = "" }: { className?: string }) {
  return (
    <form action="/estacoes" role="search" className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
      <input
        type="search"
        name="q"
        placeholder="Buscar estação…"
        autoComplete="off"
        spellCheck={false}
        aria-label="Buscar estação"
        maxLength={60}
        className="h-9 w-full rounded-lg border border-rule bg-surface-1 pl-9 pr-3 text-sm outline-none placeholder:text-ink-2 focus-visible:border-brand-2 focus-visible:ring-2 focus-visible:ring-brand-2/40"
      />
    </form>
  );
}

export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Esc fecha o menu móvel e devolve o foco ao botão que o abriu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const link = (mobile: boolean) =>
    ITEMS.map((item) => {
      const active = isActive(pathname, item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setOpen(false)}
          aria-current={active ? "page" : undefined}
          className={
            mobile
              ? `block rounded-lg px-3 py-2.5 text-base ${active ? "bg-surface-2 text-strong" : "text-ink"}`
              : `relative whitespace-nowrap rounded-lg px-2 py-2 transition-colors xl:px-2.5 ${
                  active
                    ? "text-strong after:absolute after:inset-x-2 after:-bottom-[11px] after:h-0.5 after:rounded-full after:bg-brand-2"
                    : "text-ink-2 hover:text-strong"
                }`
          }
        >
          {item.label}
        </Link>
      );
    });

  return (
    <>
      <nav className="hidden items-center gap-0.5 text-sm font-medium lg:flex" aria-label="Principal">
        {link(false)}
      </nav>
      <StationSearch className="ml-auto hidden w-56 md:block lg:w-44 lg:shrink-0 xl:w-56" />
      <Link
        href="/#alertas"
        className="hidden size-9 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-surface-2 hover:text-strong md:grid lg:hidden xl:grid"
        aria-label="Alertas da rede e linhas que você segue"
        title="Alertas da rede"
      >
        <Bell className="size-5" aria-hidden="true" />
      </Link>
      <button
        ref={toggleRef}
        type="button"
        className="ml-auto grid size-10 place-items-center rounded-lg text-ink hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2 md:ml-2 lg:hidden"
        aria-expanded={open}
        aria-controls="menu-movel"
        aria-label={open ? "Fechar menu" : "Abrir menu"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
      </button>
      {open && (
        <div id="menu-movel" className="absolute inset-x-0 top-full border-b border-rule bg-surface px-4 pb-4 pt-2 lg:hidden">
          <StationSearch className="mb-2 md:hidden" />
          <nav aria-label="Principal (celular)">{link(true)}</nav>
          <div className="mt-2 border-t border-rule px-3 pt-3 empty:hidden">
            <InstallButton helpId="instalar-ajuda-menu" />
          </div>
        </div>
      )}
    </>
  );
}
