import { describe, expect, it } from "vitest";
import { baseStyle, boundsOf, linesGeoJSON, routeGeoJSON, stationsGeoJSON } from "../../web/lib/map3d";
import type { LiveLine, Network } from "../../web/lib/network";

const network: Network = {
  lines: [
    { id: 1, name: "Azul", color: "#0455a1", operator: null, mode: null, stations: ["a", "b", "c"] },
    { id: 3, name: "Vermelha", color: "#ee372f", operator: null, mode: null, stations: ["b", "d"] },
  ],
  stations: {
    a: { id: "a", name: "A", lat: -23.5, lon: -46.6, wikidataId: null, lines: [1] },
    b: { id: "b", name: "B", lat: -23.55, lon: -46.63, wikidataId: null, lines: [1, 3] },
    c: { id: "c", name: "C", lat: -23.6, lon: -46.64, wikidataId: null, lines: [1] },
    d: { id: "d", name: "D", lat: -23.54, lon: -46.5, wikidataId: null, lines: [3] },
  },
};
const live = (s: LiveLine["status"]): LiveLine => ({ status: s, isStale: false, detail: null });

describe("mapa 3D", () => {
  it("linhas em [lon, lat], na ordem das estações, selecionadas por cima", () => {
    const fc = linesGeoJSON(network, new Set([1]));
    expect(fc.features.map((f) => f.properties.id)).toEqual([3, 1]);
    expect(fc.features[1].geometry.coordinates[0]).toEqual([-46.6, -23.5]);
    expect(fc.features[0].properties.active).toBe(false);
  });

  it("estações com a situação ao vivo e ids numéricos únicos", () => {
    const fc = stationsGeoJSON(network, { 1: live("normal"), 3: live("paralyzed") }, new Set());
    const by = Object.fromEntries(fc.features.map((f) => [f.properties.id, f.properties]));
    expect(by.a.health).toBe("ok");
    expect(by.b.health).toBe("problem");
    expect(by.b.interchange).toBe(true);
    expect(new Set(fc.features.map((f) => f.id)).size).toBe(4);
  });

  it("sem leitura, a estação fica neutra", () => {
    const fc = stationsGeoJSON(network, {}, new Set());
    expect(fc.features.every((f) => f.properties.health === "none")).toBe(true);
  });

  it("caixa das estações e caso vazio", () => {
    expect(boundsOf(network, ["a", "d"])).toEqual([[-46.6, -23.54], [-46.5, -23.5]]);
    expect(boundsOf(network, ["x"])).toBeNull();
  });

  it("trajeto: trem na cor da linha e trecho a pé", () => {
    const fc = routeGeoJSON(network, { rides: [{ lineId: 3, stations: ["b", "d"] }], walks: [["a", "b"]] });
    expect(fc.features.map((f) => [f.properties.kind, f.properties.color])).toEqual([["ride", "#ee372f"], ["walk", "#eaf1ff"]]);
    expect(routeGeoJSON(network, null).features).toEqual([]);
  });

  it("estilo usa só o OpenFreeMap e credita o OpenStreetMap", () => {
    const json = JSON.stringify(baseStyle());
    const hosts = new Set([...json.matchAll(/https:\/\/([a-z0-9.-]+)\//g)].map((m) => m[1]));
    expect([...hosts].filter((h) => !/openfreemap\.org|openmaptiles\.org|openstreetmap\.org/.test(h))).toEqual([]);
    expect(json).toContain("colaboradores do OpenStreetMap");
  });
});

describe("estilo do modo Ruas", () => {
  it("troca prédios em relevo por prédios planos e mostra nomes das ruas", () => {
    const ids = (st: Record<string, unknown>) => (st.layers as { id: string; type: string }[]).map((l) => l.id);
    const flat = baseStyle({ flat: true });
    expect(ids(flat)).toContain("road-names");
    expect(ids(flat)).toContain("buildings");
    expect(ids(flat)).not.toContain("buildings-3d");
    expect((flat.layers as { type: string }[]).some((l) => l.type === "fill-extrusion")).toBe(false);
    expect(ids(baseStyle())).toContain("buildings-3d");
    expect(ids(baseStyle())).not.toContain("road-names");
  });
});

