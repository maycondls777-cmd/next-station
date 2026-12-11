"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { fold } from "@/lib/network";
import { Chip } from "@/components/network/network-search";

export function StationIndex({
  stations,
  colors,
  initialQuery,
}: {
  stations: { id: string; name: string; lines: number[] }[];
  colors: Record<number, string>;
  initialQuery: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const filtered = useMemo(() => {
    const q = fold(query);
    return q ? stations.filter((s) => fold(s.name).includes(q)) : stations;
  }, [stations, query]);

  return (
    <div className="mt-4 space-y-4">
      <div className="relative max-w-md">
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
              {s.lines.length > 1 && <span className="ml-auto shrink-0 text-xs text-ink-2">integração</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
