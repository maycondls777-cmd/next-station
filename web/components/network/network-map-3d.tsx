"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { CameraOptions, ExpressionSpecification, GeoJSONSource, Map as MlMap, MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { baseStyle, boundsOf, linesGeoJSON, routeGeoJSON, SP_CENTER, stationsGeoJSON } from "@/lib/map3d";
import type { LiveLine, Network } from "@/lib/network";
import { LineLegend } from "./line-legend";
import type { MapHandle, MapRoute } from "./network-map";

const HOME_3D = { center: SP_CENTER, zoom: 10.4, pitch: 52, bearing: -14 };
/** Modo "Ruas": visto de cima, sem inclinar nem girar. */
const HOME_FLAT = { center: SP_CENTER, zoom: 11, pitch: 0, bearing: 0 };
const OK = "#2fd06a";
const PROBLEM = "#ff5c5f";
const NEUTRAL_FILL = "#0b1530";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Mapa 3D da rede (MapLibre + mapa vetorial do OpenFreeMap): prédios em
 * relevo, linhas nas cores oficiais e estações pela situação ao vivo.
 * Carregado só quando a pessoa escolhe "3D" (next/dynamic, sem SSR).
 */
export default function NetworkMap3D({
  network,
  live,
  activeLines,
  selectedId,
  onSelect,
  route = null,
  flat = false,
  ref,
}: {
  network: Network;
  live: Record<number, LiveLine>;
  activeLines: ReadonlySet<number>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  route?: MapRoute | null;
  /** Modo "Ruas": mapa plano, com nomes das ruas. Fixo durante a vida do mapa. */
  flat?: boolean;
  ref?: Ref<MapHandle>;
}) {
  const HOME = flat ? HOME_FLAT : HOME_3D;
  const wrapRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Dados atuais para o carregamento inicial (o mapa nasce depois do 1º render).
  const hasRoute = Boolean(route && route.rides.length + route.walks.length > 0);
  // Com trajeto, as linhas fora dele ficam apagadas (como no mapa 2D).
  const dimAll = hasRoute ? new Set<number>([-1]) : activeLines;
  const dataRef = useRef({ network, live, activeLines: dimAll, selectedId, route });
  useEffect(() => {
    dataRef.current = { network, live, activeLines: dimAll, selectedId, route };
  });

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let map: MlMap | null = null;

    import("maplibre-gl")
      .then(({ default: maplibregl }) => {
        if (cancelled || !wrapRef.current) return;
        const reduced = prefersReducedMotion();
        try {
          map = new maplibregl.Map({
            container: wrapRef.current,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            style: baseStyle({ flat }) as any,
            center: HOME.center,
            zoom: HOME.zoom,
            pitch: HOME.pitch,
            bearing: reduced || flat ? HOME.bearing : HOME.bearing - 28,
            maxPitch: flat ? 0 : 70,
            dragRotate: !flat,
            pitchWithRotate: !flat,
            touchPitch: !flat,
            minZoom: 8.5,
            maxZoom: 18,
            attributionControl: { compact: true },
            // crédito exigido pelo OpenFreeMap/OpenStreetMap, recolhido num "i"
            locale: {
              "NavigationControl.ZoomIn": "Aproximar",
              "NavigationControl.ZoomOut": "Afastar",
              "NavigationControl.ResetBearing": "Voltar para o norte",
            },
          });
        } catch {
          setFailed(true);
          return;
        }
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ visualizePitch: !flat, showCompass: !flat }), "top-right");
        map.on("error", (e) => {
          // Sem WebGL o MapLibre avisa por aqui; falhas de um mosaico isolado não derrubam o mapa.
          if (String(e.error?.message ?? "").toLowerCase().includes("webgl")) setFailed(true);
        });

        if (flat) map.touchZoomRotate.disableRotation();
        map.on("load", () => {
          if (!map) return;
          const d = dataRef.current;
          map.addSource("lines", { type: "geojson", data: linesGeoJSON(d.network, d.activeLines) });
          map.addSource("stations", { type: "geojson", data: stationsGeoJSON(d.network, d.live, d.activeLines) });
          map.addSource("selected", { type: "geojson", data: selectedPoint(d.network, d.selectedId) });
          map.addSource("route", { type: "geojson", data: routeGeoJSON(d.network, d.route) as never });

          const activeOpacity = (on: number, off: number): ExpressionSpecification => ["case", ["get", "active"], on, off];
          map.addLayer({
            id: "lines-glow",
            type: "line",
            source: "lines",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              "line-color": ["get", "color"],
              "line-width": ["interpolate", ["linear"], ["zoom"], 9, 6, 15, 22],
              "line-blur": ["interpolate", ["linear"], ["zoom"], 9, 4, 15, 14],
              "line-opacity": activeOpacity(0.45, 0.04),
            },
          });
          map.addLayer({
            id: "lines",
            type: "line",
            source: "lines",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              "line-color": ["get", "color"],
              "line-width": ["interpolate", ["linear"], ["zoom"], 9, 2, 15, 6],
              "line-opacity": activeOpacity(1, 0.15),
            },
          });
          map.addLayer({
            id: "route-casing",
            type: "line",
            source: "route",
            filter: ["==", ["get", "kind"], "ride"],
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": "#eaf1ff", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 6, 15, 12] },
          });
          map.addLayer({
            id: "route",
            type: "line",
            source: "route",
            layout: { "line-cap": "round", "line-join": "round" },
            filter: ["==", ["get", "kind"], "ride"],
            paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, 3.5, 15, 8] },
          });
          map.addLayer({
            id: "route-walk",
            type: "line",
            source: "route",
            filter: ["==", ["get", "kind"], "walk"],
            layout: { "line-cap": "round" },
            paint: { "line-color": "#eaf1ff", "line-width": 2.5, "line-dasharray": [0.5, 2] },
          });
          map.addLayer({
            id: "stations-pulse",
            type: "circle",
            source: "stations",
            filter: ["all", ["==", ["get", "health"], "problem"], ["get", "active"]],
            paint: { "circle-color": PROBLEM, "circle-radius": 8, "circle-opacity": 0.35, "circle-blur": 0.6 },
          });
          map.addLayer({
            id: "stations",
            type: "circle",
            source: "stations",
            paint: {
              "circle-radius": [
                "interpolate",
                ["linear"],
                ["zoom"],
                9,
                ["case", ["get", "interchange"], 3.5, 2],
                15,
                ["case", ["get", "interchange"], 9, 6],
              ],
              "circle-color": [
                "match",
                ["get", "health"],
                "ok",
                OK,
                "problem",
                PROBLEM,
                ["case", ["get", "interchange"], "#ffffff", NEUTRAL_FILL],
              ],
              "circle-stroke-color": ["case", ["get", "interchange"], "#ffffff", ["get", "color"]],
              "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 9, 1, 15, 2.5],
              "circle-opacity": activeOpacity(1, 0.15),
              "circle-stroke-opacity": activeOpacity(1, 0.15),
              "circle-pitch-alignment": "map",
            },
          });
          map.addLayer({
            id: "selected",
            type: "circle",
            source: "selected",
            paint: {
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 9, 15, 18],
              "circle-color": "#4d8dff",
              "circle-opacity": 0.2,
              "circle-stroke-color": "#4d8dff",
              "circle-stroke-width": 2,
              "circle-pitch-alignment": "map",
            },
          });
          map.addLayer({
            id: "stations-label",
            type: "symbol",
            source: "stations",
            filter: ["any", ["get", "interchange"], [">=", ["zoom"], 12.5]],
            layout: {
              "text-field": ["get", "name"],
              "text-font": ["Noto Sans Bold"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 10, 10, 15, 13],
              "text-offset": [0, 1.1],
              "text-anchor": "top",
              "text-optional": true,
            },
            paint: {
              "text-color": "#eaf1ff",
              "text-halo-color": "#050b1c",
              "text-halo-width": 1.6,
              "text-opacity": activeOpacity(1, 0.2),
            },
          });

          map.on("click", "stations", (e: MapLayerMouseEvent) => {
            const id = e.features?.[0]?.properties?.id;
            if (typeof id === "string") onSelectRef.current(id);
          });
          map.on("mouseenter", "stations", () => {
            if (map) map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", "stations", () => {
            if (map) map.getCanvas().style.cursor = "";
          });

          // Estações com problema "respiram" (sem animação se a pessoa pediu menos movimento).
          if (!reduced) {
            const tick = (t: number) => {
              const k = (Math.sin(t / 420) + 1) / 2;
              if (map?.getLayer("stations-pulse")) {
                map.setPaintProperty("stations-pulse", "circle-radius", 8 + k * 10);
                map.setPaintProperty("stations-pulse", "circle-opacity", 0.45 - k * 0.35);
              }
              raf = requestAnimationFrame(tick);
            };
            raf = requestAnimationFrame(tick);
            if (!flat) map.easeTo({ bearing: HOME.bearing, duration: 2600 });
          }
          setReady(true);
        });
      })
      .catch(() => setFailed(true));

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      map?.remove();
      mapRef.current = null;
    };
    // O mapa nasce uma vez; trocar entre "Ruas" e "3D" remonta o componente (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Situação ao vivo, linhas escolhidas e estação selecionada.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const active = hasRoute ? new Set<number>([-1]) : activeLines;
    (map.getSource("lines") as GeoJSONSource | undefined)?.setData(linesGeoJSON(network, active) as never);
    (map.getSource("stations") as GeoJSONSource | undefined)?.setData(stationsGeoJSON(network, live, active) as never);
    (map.getSource("route") as GeoJSONSource | undefined)?.setData(routeGeoJSON(network, route) as never);
  }, [ready, network, live, activeLines, route, hasRoute]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("selected") as GeoJSONSource | undefined)?.setData(selectedPoint(network, selectedId) as never);
  }, [ready, network, selectedId]);

  useImperativeHandle(
    ref,
    () => {
      const move = (opts: CameraOptions) => {
        const map = mapRef.current;
        if (!map) return;
        if (prefersReducedMotion()) map.jumpTo(opts);
        else map.flyTo({ ...opts, duration: 1600, essential: true });
      };
      const fit = (ids: string[]) => {
        const map = mapRef.current;
        const b = boundsOf(network, ids);
        if (!map || !b) return;
        map.fitBounds(b, {
          padding: 60,
          pitch: HOME.pitch,
          bearing: map.getBearing(),
          maxZoom: 15,
          duration: prefersReducedMotion() ? 0 : 1600,
        });
      };
      return {
        focusStation: (id: string) => {
          const s = network.stations[id];
          if (s) move({ center: [s.lon, s.lat], zoom: flat ? 16 : 15.2, pitch: flat ? 0 : 62 });
        },
        focusStations: fit,
        focusLine: (id: number) => fit(network.lines.find((l) => l.id === id)?.stations ?? []),
        reset: () => move(HOME),
      };
    },
    [network, HOME, flat],
  );

  if (failed) {
    return (
      <div className="grid h-full place-items-center p-6 text-center text-sm text-ink-2">
        Este mapa não abriu neste aparelho (ele precisa de WebGL). Use o mapa Esquemático ou o Geográfico.
      </div>
    );
  }

  return (
    <div className="map3d relative h-full w-full">
      <div ref={wrapRef} className="h-full w-full" aria-label="Mapa 3D da rede metropolitana" role="region" />
      {!ready && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-ink-2" aria-busy="true">
          Carregando mapa 3D…
        </div>
      )}
      <LineLegend compact health={Object.keys(live).length > 0} />
    </div>
  );
}

function selectedPoint(network: Network, id: string | null) {
  const s = id ? network.stations[id] : null;
  return {
    type: "FeatureCollection" as const,
    features: s
      ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: [s.lon, s.lat] } }]
      : [],
  };
}
