"use client";

import { Bus, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { fold } from "@/lib/network";
import { Chip } from "@/components/network/network-search";

export function StationIndex({
  stations,
  colors,
  initialQuery,
}: {
  stations: { id: string; name: string; lines: number[]; bus?: boolean }[];
  colors: Record<number, string>;
  initialQuery: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [busOnly, setBusOnly] = useState(false);
  const filtered = useMemo(() => {
    const q = fold(query);
    return stations.filter((s) => (!q || fold(s.name).includes(q)) && (!busOnly || s.bus));
  }, [stations, query, busOnly]);

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-full max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtrar pelo nome"
          aria-label="Filtrar estações pelo nome"
          className="h-11 w-full rounded-lg border border-rule bg-surface-1 pl-9 pr-3 text-sm outline-none focus:border-brand-2 focus:ring-2 focus:ring-brand/30"
        />
      </div>
      <button
        type="button"
        onClick={() => setBusOnly((v) => !v)}
        aria-pressed={busOnly}
        className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition ${
          busOnly ? "border-brand bg-brand text-white" : "border-rule text-ink hover:border-rule-strong hover:bg-surface-1"
        }`}
      >
        <Bus className="size-4" aria-hidden="true" />
        Integração com ônibus
      </button>
      </div>
      <p className="text-sm text-ink-2" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "estação" : "estações"}
      </p>
      <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((s) => (
          <li key={s.id} className="border-b border-rule">
            <Link href={`/rede?estacao=${s.id}`} className="flex items-center gap-2 py-2.5 text-sm hover:text-strong">
              <span className="flex shrink-0 gap-0.5">
                {s.lines.map((l) => (
                  <Chip key={l} id={l} color={colors[l]} small />
                ))}
              </span>
              <span className="truncate">{s.name}</span>
              <span className="ml-auto flex shrink-0 items-center gap-2 text-xs text-ink-2">
                {s.bus && <Bus className="size-3.5 text-brand" aria-label="Integração com ônibus" />}
                {s.lines.length > 1 && <span>integração</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
