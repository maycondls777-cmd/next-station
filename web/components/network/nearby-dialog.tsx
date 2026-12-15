"use client";

import { MapPinned, X } from "lucide-react";
import { useRef, useState } from "react";
import type { NetworkStation } from "@/lib/network";
import { StationMap } from "./station-map";

// Entorno da estação dentro da própria página: o usuário não sai da NextSampa.
// O mapa (Google Maps ou OpenStreetMap) fica em StationMap e só carrega ao abrir.
export function NearbyButton({ station }: { station: NetworkStation }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          ref.current?.showModal();
          setOpen(true);
        }}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rule px-2.5 text-sm font-medium hover:bg-surface-2"
      >
        <MapPinned className="size-4" aria-hidden="true" />
        Entorno
      </button>
      <dialog
        ref={ref}
        aria-labelledby={`nearby-${station.id}`}
        onClose={() => setOpen(false)}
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
            <p className="text-xs text-ink-2">Ruas e pontos próximos.</p>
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
        <StationMap station={station} active={open} />
      </dialog>
    </>
  );
}
