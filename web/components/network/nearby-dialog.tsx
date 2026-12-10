"use client";

import { MapPinned, X } from "lucide-react";
import { useRef } from "react";
import type { NetworkStation } from "@/lib/network";

// Entorno da estação num mapa do OpenStreetMap embutido na própria página:
// o usuário não sai da NextSampa. O iframe roda em sandbox sem popups nem
// navegação do topo, então nenhum clique dentro dele abre outro site.
const SPAN_LON = 0.0075;
const SPAN_LAT = 0.005;

export function NearbyButton({ station }: { station: NetworkStation }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { lat, lon } = station;
  const bbox = [lon - SPAN_LON, lat - SPAN_LAT, lon + SPAN_LON, lat + SPAN_LAT].map((n) => n.toFixed(5)).join(",");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)},${lon.toFixed(6)}`;

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rule px-2.5 text-sm font-medium hover:bg-surface-2"
      >
        <MapPinned className="size-4" aria-hidden="true" />
        Entorno
      </button>
      <dialog
        ref={ref}
        aria-labelledby={`nearby-${station.id}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto w-[min(920px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-rule bg-surface-1 p-0 text-ink shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
          <MapPinned className="size-5 text-brand-2" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 id={`nearby-${station.id}`} className="truncate font-semibold">
              Entorno da estação {station.name}
            </h2>
            <p className="text-xs text-ink-2">Ruas e pontos próximos. Posição da estação conforme o Wikidata.</p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
            aria-label="Fechar entorno"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <iframe
          key={src}
          title={`Mapa do entorno da estação ${station.name}`}
          src={src}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="strict-origin-when-cross-origin"
          className="block h-[min(70vh,560px)] w-full bg-surface-2"
        />
        <p className="px-4 py-2 text-[11px] text-ink-2">Mapa © colaboradores do OpenStreetMap (ODbL).</p>
      </dialog>
    </>
  );
}
