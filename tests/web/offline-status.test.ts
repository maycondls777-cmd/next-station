import { describe, expect, it } from "vitest";
import { formatAge, mergeSnapshot, parseSnapshot, snapshotTime, toSnapshotLines, type SnapshotLine } from "../../web/lib/offline-status";
import type { CurrentLine } from "../../web/lib/types";

const line = (id: number, status: SnapshotLine["status"], seenAt: string | null): SnapshotLine => ({
  id, name: `L${id}`, color: "#000000", status, detail: null, seenAt,
});

describe("última situação guardada", () => {
  it("leitura velha não vira situação", () => {
    const cur = {
      line_id: 1, line_name: "Azul", color_hex: "#0455A1", status: "normal", is_stale: true,
      detail_title: "x", status_text: null, last_seen_at: "2026-12-16T10:00:00Z",
    } as unknown as CurrentLine;
    expect(toSnapshotLines([cur])[0]).toMatchObject({ id: 1, status: null, detail: null });
  });

  it("cada linha fica com a leitura mais recente", () => {
    const prev = { savedAt: 1, lines: [line(1, "normal", "2026-12-16T10:05:00Z"), line(2, "partial", "2026-12-16T10:00:00Z")] };
    const merged = mergeSnapshot(prev, [line(1, "paralyzed", "2026-12-16T10:00:00Z"), line(2, "normal", "2026-12-16T10:06:00Z")], 99);
    expect(merged.savedAt).toBe(99);
    expect(merged.lines.map((l) => l.status)).toEqual(["normal", "normal"]);
  });

  it("horário é o da leitura mais recente", () => {
    const s = { savedAt: 5, lines: [line(1, "normal", "2026-12-16T10:00:00Z"), line(2, "normal", "2026-12-16T10:07:00Z")] };
    expect(snapshotTime(s)).toBe(Date.parse("2026-12-16T10:07:00Z"));
    expect(snapshotTime({ savedAt: 5, lines: [line(1, null, null)] })).toBe(5);
  });

  it("ignora dado guardado inválido", () => {
    expect(parseSnapshot("{oops")).toBeNull();
    expect(parseSnapshot(JSON.stringify({ lines: [] }))).toBeNull();
    expect(parseSnapshot(null)).toBeNull();
  });

  it("formata a idade no horário de São Paulo", () => {
    const ts = Date.parse("2026-12-16T13:30:00Z");
    expect(formatAge(ts, ts + 12 * 60_000)).toEqual({ time: "10:30", ago: "há 12 min" });
    expect(formatAge(ts, ts + 3 * 3600_000).ago).toBe("há 3 h");
  });
});
