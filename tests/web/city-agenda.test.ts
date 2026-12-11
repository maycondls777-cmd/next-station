import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AGENDA, AGENDA_LINE_COLORS, AGENDA_SOURCES, agendaActive } from "../../web/lib/city-agenda.ts";

// Cadastro mais recente das estações (gerado do Wikidata pelo import-stations).
const dir = join(import.meta.dirname, "../../supabase/migrations");
const latest = readdirSync(dir)
  .filter((f) => f.endsWith("_stations_data.sql"))
  .sort()
  .at(-1)!;
const sql = readFileSync(join(dir, latest), "utf8");
const stationName = new Map([...sql.matchAll(/\('([a-z0-9-]+)', '([^']+)'/g)].map((m) => [m[1], m[2]]));
const lineColor = new Map([...sql.matchAll(/\((\d+), '[^']+', '(#[0-9a-f]{6})'/g)].map((m) => [Number(m[1]), m[2]]));
const stops = new Set([...sql.matchAll(/\((\d+), '([a-z0-9-]+)', \d+\)/g)].map((m) => `${m[1]}:${m[2]}`));

const items = AGENDA.groups.flatMap((g) => g.items);

describe("agenda do fim de semana", () => {
  it("estações existem no cadastro, com o nome e as linhas certas", () => {
    for (const item of items) {
      expect(item.stations.length).toBeGreaterThan(0);
      for (const s of item.stations) {
        expect(stationName.get(s.id)).toBe(s.name);
        for (const l of s.lines) expect(stops.has(`${l}:${s.id}`)).toBe(true);
        const all = [...stops].filter((k) => k.endsWith(`:${s.id}`)).map((k) => Number(k.split(":")[0]));
        expect([...s.lines].sort((a, b) => a - b)).toEqual(all.sort((a, b) => a - b));
      }
    }
  });

  it("cores das linhas iguais às do cadastro", () => {
    for (const item of items)
      for (const s of item.stations)
        for (const l of s.lines) expect(AGENDA_LINE_COLORS[l]).toBe(lineColor.get(l));
  });

  it("todo item tem fonte em https e ids únicos", () => {
    const ids = items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of items) {
      expect(item.sources.length).toBeGreaterThan(0);
      expect(item.when.length).toBeGreaterThan(0);
    }
    for (const s of Object.values(AGENDA_SOURCES)) expect(new URL(s.url).protocol).toBe("https:");
  });

  it("só aparece dentro do período", () => {
    expect(agendaActive(new Date("2026-12-10T23:59:00-03:00"))).toBe(false);
    expect(agendaActive(new Date("2026-12-12T15:00:00-03:00"))).toBe(true);
    expect(agendaActive(new Date("2026-12-14T00:00:01-03:00"))).toBe(false);
  });
});
