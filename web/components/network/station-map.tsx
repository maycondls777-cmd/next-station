"use client";

import { useEffect, useRef, useState } from "react";
import { GOOGLE_MAPS_MAP_ID, googleMapsEnabled, loadGoogleMaps, NEXTSAMPA_DARK_STYLE, onGoogleMapsAuthFailure } from "@/lib/google-maps";
import type { NetworkStation } from "@/lib/network";
import { cn } from "@/lib/utils";

type Mode = "google-loading" | "google" | "osm";

const SPAN_LON = 0.0075;
const SPAN_LAT = 0.005;
const MAP_HEIGHT = "h-[min(70vh,560px)]";

/**
 * Mapa do Entorno de uma estação.
 * Com chave do Google Maps: mapa do Google no tema escuro, com a estação marcada.
 * Sem chave, ou se o Google falhar ou recusar a chave: OpenStreetMap embutido.
 * O mapa só é criado quando o diálogo abre (`active`).
 */
export function StationMap({ station, active }: { station: NetworkStation; active: boolean }) {
  const [mode, setMode] = useState<Mode>(() => (googleMapsEnabled() ? "google-loading" : "osm"));
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | google.maps.marker.AdvancedMarkerElement | null>(null);

  // Chave recusada pelo Google em qualquer momento: troca para o OpenStreetMap.
  useEffect(() => {
    if (mode === "osm") return;
    return onGoogleMapsAuthFailure(() => setMode("osm"));
  }, [mode]);

  useEffect(() => {
    if (!active || mode === "osm") return;
    let cancelled = false;
    const position = { lat: station.lat, lng: station.lon };

    loadGoogleMaps()
      .then(({ maps, marker }) => {
        if (cancelled || !containerRef.current) return;
        if (!mapRef.current) {
          mapRef.current = new maps.Map(containerRef.current, {
            center: position,
            zoom: 16,
            backgroundColor: "#0a1430",
            ...(GOOGLE_MAPS_MAP_ID ? { mapId: GOOGLE_MAPS_MAP_ID, colorScheme: google.maps.ColorScheme.DARK } : { styles: NEXTSAMPA_DARK_STYLE }),
            mapTypeControl: false,
            fullscreenControl: false,
            streetViewControl: true,
            // Como no OpenStreetMap: cliques no mapa não levam o usuário a outro site.
            clickableIcons: false,
            gestureHandling: "greedy",
          });
        } else {
          mapRef.current.setCenter(position);
          mapRef.current.setZoom(16);
        }

        if (markerRef.current) {
          const current = markerRef.current;
          if (current instanceof google.maps.Marker) {
            current.setPosition(position);
            current.setTitle(station.name);
          } else {
            current.position = position;
            current.title = station.name;
          }
        } else if (GOOGLE_MAPS_MAP_ID) {
          const pin = new marker.PinElement({ background: "#1f6bff", borderColor: "#ffffff", glyphColor: "#ffffff", scale: 1.1 });
          markerRef.current = new marker.AdvancedMarkerElement({ map: mapRef.current, position, title: station.name, content: pin.element });
        } else {
          markerRef.current = new google.maps.Marker({
            map: mapRef.current,
            position,
            title: station.name,
            icon: { path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: "#1f6bff", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 },
          });
        }
        setMode("google");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.warn("[Entorno] Google Maps indisponível; usando o OpenStreetMap.", err);
        setMode("osm");
      });

    return () => {
      cancelled = true;
    };
  }, [active, mode, station.lat, station.lon, station.name]);

  if (mode === "osm") return <OsmEmbed station={station} />;

  return (
    <>
      <div className={cn("relative bg-surface-2", MAP_HEIGHT)} aria-busy={mode === "google-loading"}>
        <div ref={containerRef} role="region" aria-label={`Mapa do entorno da estação ${station.name}`} className="absolute inset-0" />
        {mode === "google-loading" && (
          <p className="absolute inset-0 grid place-items-center text-sm text-ink-2" role="status">
            Carregando mapa…
          </p>
        )}
      </div>
      <p className="px-4 py-2 text-[11px] text-ink-2">Mapa do Google. Posição da estação conforme o Wikidata.</p>
    </>
  );
}

/**
 * OpenStreetMap embutido. O iframe roda em sandbox sem popups nem navegação do
 * topo, então nenhum clique dentro dele abre outro site.
 */
function OsmEmbed({ station }: { station: NetworkStation }) {
  const { lat, lon } = station;
  const bbox = [lon - SPAN_LON, lat - SPAN_LAT, lon + SPAN_LON, lat + SPAN_LAT].map((n) => n.toFixed(5)).join(",");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)},${lon.toFixed(6)}`;
  return (
    <>
      <iframe
        key={src}
        title={`Mapa do entorno da estação ${station.name}`}
        src={src}
        loading="lazy"
        sandbox="allow-scripts allow-same-origin"
        referrerPolicy="strict-origin-when-cross-origin"
        className={cn("block w-full bg-surface-2", MAP_HEIGHT)}
      />
      <p className="px-4 py-2 text-[11px] text-ink-2">Mapa © colaboradores do OpenStreetMap (ODbL). Posição da estação conforme o Wikidata.</p>
    </>
  );
}
