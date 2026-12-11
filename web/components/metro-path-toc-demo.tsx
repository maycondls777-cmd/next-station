"use client";

import { useState } from "react";
import { MetroPathToc, type MetroPathTocItem } from "@/components/ui/metro-path-toc";

/**
 * Demonstração do MetroPathToc com estações principais e ramificações.
 * Os ids precisam existir na página para a rolagem e o scroll spy; aqui as
 * seções de exemplo são geradas logo ao lado do sumário.
 */
const ITEMS: MetroPathTocItem[] = [
  { id: "demo-visao-geral", label: "Visão geral" },
  { id: "demo-instalacao", label: "Instalação" },
  { id: "demo-dependencias", label: "Dependências", depth: 1 },
  { id: "demo-configuracao", label: "Configuração", depth: 1 },
  { id: "demo-uso", label: "Uso" },
  { id: "demo-props", label: "Propriedades", depth: 1 },
  { id: "demo-temas", label: "Temas", depth: 2 },
  { id: "demo-acessibilidade", label: "Acessibilidade" },
];

export default function MetroPathTocDemo() {
  const [active, setActive] = useState(ITEMS[0].id);
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-5 py-10 lg:grid-cols-[16rem_1fr]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <MetroPathToc items={ITEMS} activeId={active} onSelect={(id) => setActive(id)} title="Nesta página" />
      </aside>
      <div className="space-y-24">
        {ITEMS.map((it) => (
          <section key={it.id} id={it.id} className="scroll-mt-24">
            <h2 className="text-2xl font-semibold text-strong">{it.label}</h2>
            <p className="mt-2 h-64 text-sm text-ink-2">Conteúdo de exemplo da seção “{it.label}”.</p>
          </section>
        ))}
      </div>
    </div>
  );
}
