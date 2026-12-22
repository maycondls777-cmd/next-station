// Mapa 3D da rede: dados (GeoJSON) e estilo do mapa de fundo.
// Funções puras; o componente (components/network/network-map-3d.tsx) só
// entrega isto ao MapLibre.
//
// O traçado liga as estações em ordem, em linha reta (igual ao modo
// Geográfico): é a posição real das estações, não o desenho dos trilhos.

import { MAP_TILES_ORIGIN } from "./csp.ts";
import type { LiveLine, Network } from "./network.ts";
import { stationHealth } from "./network-live.ts";

type Position = [number, number];

export interface LineFeature {
  type: "Feature";
  properties: { id: number; color: string; active: boolean };
  geometry: { type: "LineString"; coordinates: Position[] };
}

export interface StationFeature {
  type: "Feature";
  id: number;
  properties: {
    id: string;
    name: string;
    /** "ok" | "problem" | "none" */
    health: string;
    interchange: boolean;
    active: boolean;
    /** Cor da linha (a primeira, nas integrações), para o anel da estação. */
    color: string;
  };
  geometry: { type: "Point"; coordinates: Position };
}

export interface FeatureCollection<F> {
  type: "FeatureCollection";
  features: F[];
}

/** Centro inicial: Sé. */
export const SP_CENTER: Position = [-46.6339, -23.5503];

const isActive = (lineIds: number[], active: ReadonlySet<number>) =>
  active.size === 0 || lineIds.some((id) => active.has(id));

export function linesGeoJSON(network: Network, active: ReadonlySet<number>): FeatureCollection<LineFeature> {
  const features: LineFeature[] = [];
  for (const line of network.lines) {
    const coordinates = line.stations
      .map((id) => network.stations[id])
      .filter(Boolean)
      .map((s): Position => [s.lon, s.lat]);
    if (coordinates.length < 2) continue;
    features.push({
      type: "Feature",
      properties: { id: line.id, color: line.color, active: isActive([line.id], active) },
      geometry: { type: "LineString", coordinates },
    });
  }
  // Selecionadas por último, para ficarem por cima.
  features.sort((a, b) => Number(a.properties.active) - Number(b.properties.active));
  return { type: "FeatureCollection", features };
}

export function stationsGeoJSON(
  network: Network,
  live: Record<number, LiveLine>,
  active: ReadonlySet<number>,
): FeatureCollection<StationFeature> {
  const color = new Map(network.lines.map((l) => [l.id, l.color]));
  const features = Object.values(network.stations)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(
      (s, i): StationFeature => ({
        type: "Feature",
        // id numérico: o MapLibre usa para o destaque (feature-state).
        id: i + 1,
        properties: {
          id: s.id,
          name: s.name,
          health: stationHealth(s.lines, live) ?? "none",
          interchange: s.lines.length > 1,
          active: isActive(s.lines, active),
          color: color.get(s.lines[0]) ?? "#ffffff",
        },
        geometry: { type: "Point", coordinates: [s.lon, s.lat] },
      }),
    );
  return { type: "FeatureCollection", features };
}

/** Caixa [[oeste, sul], [leste, norte]] das estações, ou null se não houver. */
export function boundsOf(network: Network, stationIds: string[]): [Position, Position] | null {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const id of stationIds) {
    const st = network.stations[id];
    if (!st) continue;
    w = Math.min(w, st.lon);
    e = Math.max(e, st.lon);
    s = Math.min(s, st.lat);
    n = Math.max(n, st.lat);
  }
  return Number.isFinite(w) ? [[w, s], [e, n]] : null;
}

// ---- estilo do mapa de fundo (paleta do Nextsampa) ----------------------

const C = {
  bg: "#050b1c",
  land: "#081128",
  park: "#0a1a2c",
  water: "#0b2350",
  waterLine: "#123a7a",
  minor: "#0f1d40",
  major: "#16295a",
  motorway: "#1d3a7e",
  rail: "#22356a",
  building: "#0e1c42",
  buildingTop: "#1c3478",
  label: "#7f93c2",
  labelHalo: "#050b1c",
};

const isLine = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false];
const isPolygon = ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false];

/**
 * Estilo do mapa de fundo, sobre o mapa vetorial (OpenMapTiles) do OpenFreeMap.
 * `flat`: modo "Ruas", visto de cima: prédios planos e nomes das ruas, em
 * vez dos prédios em relevo do 3D.
 */
export function baseStyle({ flat = false }: { flat?: boolean } = {}): Record<string, unknown> {
  const style = {
    version: 8,
    glyphs: `${MAP_TILES_ORIGIN}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      openmaptiles: {
        type: "vector",
        url: `${MAP_TILES_ORIGIN}/planet`,
        attribution:
          '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores do OpenStreetMap</a>',
      },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": C.bg } },
      {
        id: "landuse",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landuse",
        filter: ["all", isPolygon, ["match", ["get", "class"], ["residential", "suburb", "neighbourhood"], true, false]],
        paint: { "fill-color": C.land, "fill-opacity": 0.8 },
      },
      {
        id: "park",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landcover",
        filter: ["all", isPolygon, ["match", ["get", "class"], ["wood", "grass", "park"], true, false]],
        paint: { "fill-color": C.park, "fill-opacity": 0.7 },
      },
      {
        id: "water",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "water",
        filter: ["all", isPolygon, ["!=", ["get", "brunnel"], "tunnel"]],
        paint: { "fill-color": C.water },
      },
      {
        id: "waterway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "waterway",
        filter: isLine,
        paint: { "line-color": C.waterLine, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.6, 16, 3] },
      },
      {
        id: "road-minor",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 12,
        filter: ["all", isLine, ["match", ["get", "class"], ["minor", "service"], true, false]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": C.minor, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 12, 0.5, 18, 10] },
      },
      {
        id: "road-major",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 9,
        filter: ["all", isLine, ["match", ["get", "class"], ["primary", "secondary", "tertiary", "trunk"], true, false]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": C.major, "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 9, 0.6, 18, 16] },
      },
      {
        id: "road-motorway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 7,
        filter: ["all", isLine, ["==", ["get", "class"], "motorway"]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": C.motorway, "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 7, 0.8, 18, 20] },
      },
      {
        id: "rail",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 11,
        filter: ["all", isLine, ["match", ["get", "class"], ["rail", "transit"], true, false]],
        paint: { "line-color": C.rail, "line-width": 1, "line-dasharray": [2, 2] },
      },
      {
        id: "buildings-3d",
        type: "fill-extrusion",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        filter: isPolygon,
        paint: {
          "fill-extrusion-color": [
            "interpolate",
            ["linear"],
            ["coalesce", ["get", "render_height"], 6],
            0,
            C.building,
            60,
            C.buildingTop,
            200,
            "#2a4fa8",
          ],
          "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, ["coalesce", ["get", "render_height"], 6]],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.85,
        },
      },
      {
        id: "place-suburb",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        minzoom: 11,
        maxzoom: 15,
        filter: ["match", ["get", "class"], ["suburb", "neighbourhood"], true, false],
        layout: {
          "text-field": ["coalesce", ["get", "name:pt"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": 10,
          "text-transform": "uppercase",
          "text-letter-spacing": 0.08,
        },
        paint: { "text-color": C.label, "text-halo-color": C.labelHalo, "text-halo-width": 1.2, "text-opacity": 0.7 },
      },
      {
        id: "place-city",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        maxzoom: 13,
        filter: ["match", ["get", "class"], ["city", "town"], true, false],
        layout: {
          "text-field": ["coalesce", ["get", "name:pt"], ["get", "name"]],
          "text-font": ["Noto Sans Bold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 8, 11, 12, 15],
        },
        paint: { "text-color": "#a9b9dd", "text-halo-color": C.labelHalo, "text-halo-width": 1.5 },
      },
    ],
  };
  if (!flat) return style;
  const layers: Record<string, unknown>[] = style.layers.filter((l) => l.id !== "buildings-3d");
  const at = layers.findIndex((l) => l.id === "place-suburb");
  layers.splice(
    at,
    0,
    {
      id: "buildings",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 14,
      filter: isPolygon,
      paint: { "fill-color": C.building, "fill-outline-color": C.buildingTop, "fill-opacity": 0.75 },
    },
    {
      id: "road-names",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "transportation_name",
      minzoom: 13,
      filter: isLine,
      layout: {
        "symbol-placement": "line",
        "text-field": ["coalesce", ["get", "name:pt"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 17, 13],
        "text-max-angle": 30,
        "symbol-spacing": 280,
      },
      paint: { "text-color": "#9fb1da", "text-halo-color": C.labelHalo, "text-halo-width": 1.4 },
    },
  );
  return { ...style, layers };
}

/** Trajeto planejado: trechos de trem (cor da linha) e trechos a pé. */
export function routeGeoJSON(
  network: Network,
  route: { rides: { lineId: number; stations: string[] }[]; walks: [string, string][] } | null,
): FeatureCollection<{
  type: "Feature";
  properties: { kind: "ride" | "walk"; color: string };
  geometry: { type: "LineString"; coordinates: Position[] };
}> {
  const color = new Map(network.lines.map((l) => [l.id, l.color]));
  const pos = (id: string): Position[] => {
    const s = network.stations[id];
    return s ? [[s.lon, s.lat]] : [];
  };
  const features = [
    ...(route?.rides ?? []).map((r) => ({
      type: "Feature" as const,
      properties: { kind: "ride" as const, color: color.get(r.lineId) ?? "#ffffff" },
      geometry: { type: "LineString" as const, coordinates: r.stations.flatMap(pos) },
    })),
    ...(route?.walks ?? []).map(([a, b]) => ({
      type: "Feature" as const,
      properties: { kind: "walk" as const, color: "#eaf1ff" },
      geometry: { type: "LineString" as const, coordinates: [...pos(a), ...pos(b)] },
    })),
  ].filter((f) => f.geometry.coordinates.length >= 2);
  return { type: "FeatureCollection", features };
}
