"use client";

import { Search, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { inkFor, searchNetwork, type Network, type SearchResult } from "@/lib/network";

export function NetworkSearch({
  network,
  onPickStation,
  onPickLine,
}: {
  network: Network;
  onPickStation: (id: string) => void;
  onPickLine: (id: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const results = useMemo(() => searchNetwork(network, query), [network, query]);

  const pick = (r: SearchResult) => {
    if (r.kind === "line") onPickLine(r.line.id);
    else onPickStation(r.station.id);
    setQuery(r.kind === "line" ? `Linha ${r.line.id} – ${r.line.name}` : r.station.name);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      setOpen(true);
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && open && results[active]) {
      pick(results[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      return;
    } else return;
    e.preventDefault();
  };

  const showList = open && query.trim().length > 0;
  const optionId = (i: number) => `${listId}-${i}`;

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Buscar estação ou linha
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
      <input
        id={`${listId}-input`}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Buscar estação ou linha"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-10 w-full rounded-lg border border-rule bg-surface-1 pl-9 pr-9 text-sm outline-none transition-colors placeholder:text-ink-2 focus:border-[#2370cd] focus:ring-2 focus:ring-[#2370cd]/20"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            setOpen(false);
          }}
          className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-ink-2 hover:bg-surface-2 hover:text-ink"
          aria-label="Limpar busca"
        >
          <X className="size-4" />
        </button>
      )}

      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Resultados"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-rule bg-surface-1 py-1 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.25)]"
        >
          {results.length === 0 && <li className="px-3 py-2 text-sm text-ink-2">Nenhuma estação ou linha encontrada.</li>}
          {results.map((r, i) => (
            <li
              key={r.kind === "line" ? `l${r.line.id}` : r.station.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              // mousedown antes do blur do campo
              onMouseDown={(e) => {
                e.preventDefault();
                pick(r);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm ${i === active ? "bg-surface-2" : ""}`}
            >
              {r.kind === "line" ? (
                <>
                  <Chip id={r.line.id} color={r.line.color} />
                  <span className="font-medium">Linha {r.line.id} – {r.line.name}</span>
                  <span className="ml-auto text-xs text-ink-2">linha</span>
                </>
              ) : (
                <>
                  <span className="flex shrink-0 gap-0.5">
                    {r.station.lines.map((id) => {
                      const line = network.lines.find((l) => l.id === id)!;
                      return <Chip key={id} id={id} color={line.color} small />;
                    })}
                  </span>
                  <span className="truncate">{r.station.name}</span>
                  {r.station.lines.length > 1 && <span className="ml-auto shrink-0 text-xs text-ink-2">integração</span>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Chip({ id, color, small }: { id: number; color: string; small?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded font-semibold tabular-nums ${
        small ? "h-4 min-w-4 px-0.5 text-[9px]" : "h-6 min-w-6 px-1 text-xs"
      }`}
      style={{ backgroundColor: color, color: inkFor(color) }}
      aria-hidden="true"
    >
      {id}
    </span>
  );
}
