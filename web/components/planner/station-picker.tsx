"use client";

import { X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { searchNetwork, type Network } from "@/lib/network";
import { Chip } from "@/components/network/network-search";

/** Campo de estação com sugestões (só estações, busca sem acento). */
export function StationPicker({
  network,
  label,
  marker,
  value,
  onChange,
}: {
  network: Network;
  label: string;
  marker: "A" | "B";
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const text = query ?? (value ? (network.stations[value]?.name ?? "") : "");
  const results = useMemo(
    () =>
      query
        ? searchNetwork(network, query, 12)
            .flatMap((r) => (r.kind === "station" ? [r.station] : []))
            .slice(0, 7)
        : [],
    [network, query],
  );
  const open = query !== null && query.trim().length > 0;

  const pick = (sid: string) => {
    onChange(sid);
    setQuery(null);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) return;
    if (e.key === "ArrowDown") setActive((i) => Math.min(results.length - 1, i + 1));
    else if (e.key === "ArrowUp") setActive((i) => Math.max(0, i - 1));
    else if (e.key === "Enter" && results[active]) pick(results[active].id);
    else if (e.key === "Escape") setQuery(null);
    else return;
    e.preventDefault();
  };

  return (
    <div className="relative">
      <label htmlFor={`${id}-in`} className="sr-only">
        {label}
      </label>
      <span
        className={`pointer-events-none absolute left-3.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-[10px] font-bold ${
          marker === "A" ? "border-2 border-brand-2 text-ink" : "bg-brand-2 text-surface"
        }`}
        aria-hidden="true"
      >
        {marker}
      </span>
      <input
        id={`${id}-in`}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `${id}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={label}
        value={text}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          if (!e.target.value) onChange(null);
        }}
        onBlur={() => setQuery(null)}
        onKeyDown={onKeyDown}
        className="h-12 w-full rounded-2xl border border-rule bg-surface/70 pl-11 pr-9 text-sm outline-none transition-colors placeholder:text-ink-2 focus:border-brand-2 focus:ring-2 focus:ring-brand/30"
      />
      {value && query === null && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded text-ink-2 hover:bg-surface-2 hover:text-ink"
          aria-label={`Limpar ${label.toLowerCase()}`}
        >
          <X className="size-4" />
        </button>
      )}
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-rule bg-surface-1 py-1 shadow-lg"
        >
          {results.length === 0 && <li className="px-3 py-2 text-sm text-ink-2">Nenhuma estação encontrada.</li>}
          {results.map((s, i) => (
            <li
              key={s.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s.id);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${i === active ? "bg-surface-2" : ""}`}
            >
              <span className="flex shrink-0 gap-0.5">
                {s.lines.map((lid) => (
                  <Chip key={lid} id={lid} color={network.lines.find((l) => l.id === lid)!.color} small />
                ))}
              </span>
              <span className="truncate">{s.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
