"use client";

import { MetroMapGallery, type MetroLine, type MetroMapGalleryLabels, type MetroStation } from "@/components/ui/metro-map-gallery";

// Rótulos ficam aqui (componente cliente) porque `lineLabel` é uma função e
// não pode ser passada de um componente de servidor.
const LABELS: MetroMapGalleryLabels = {
  close: "Fechar",
  previous: "Anterior",
  next: "Próxima",
  line: "Linha",
  station: "Estação",
  of: "de",
  lineLabel: (name) => `Linha ${name}`,
};

/** Mapa esquemático das linhas 1 a 5, com a situação atual em cada estação. */
export function LiveMap({ items, lines }: { items: MetroStation[]; lines: MetroLine[] }) {
  return (
    <MetroMapGallery
      items={items}
      lines={lines}
      labels={LABELS}
      eyebrow="Mapa esquemático · linhas 1 a 5"
      heading="Passe o mouse numa estação para ver a situação da linha"
      caption="Clique numa estação para abrir os detalhes. No teclado, use as setas."
      aria-label="Mapa interativo das linhas 1 a 5 do Metrô"
      className="rounded-lg border border-rule"
    />
  );
}
