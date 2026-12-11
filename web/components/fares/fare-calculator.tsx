"use client";

import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { useId, useState } from "react";
import { brl, channelFor, compareFares, type FareInput } from "@/lib/fares";

/** Calculadora de gasto mensal: compara os bilhetes para o uso informado. */
export function FareCalculator() {
  const [input, setInput] = useState<FareInput>({ mode: "rail", tripsPerDay: 2, daysPerMonth: 22, earlyTrips: 0, student: false });
  const set = (patch: Partial<FareInput>) =>
    setInput((cur) => {
      const next = { ...cur, ...patch };
      return { ...next, earlyTrips: Math.min(next.earlyTrips, next.tripsPerDay) };
    });

  const options = compareFares(input);
  const fitting = options.filter((o) => o.fits);
  const best = fitting[0];
  const worst = Math.max(...fitting.map((o) => o.monthCents));
  const total = input.tripsPerDay * input.daysPerMonth;
  const where = best ? channelFor(best.id) : undefined;

  return (
    <section className="card overflow-hidden" aria-labelledby="calc-titulo">
      <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-6 border-b border-rule p-5 sm:p-6 lg:border-b-0 lg:border-r">
          <div>
            <h2 id="calc-titulo" className="text-xl font-semibold tracking-[-0.02em] text-strong">
              Quanto você gasta por mês
            </h2>
            <p className="mt-1 text-sm text-ink-2">Informe como você costuma viajar. A conta usa só as tarifas oficiais.</p>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Como é a sua viagem</legend>
            <div className="grid grid-cols-2 gap-1 rounded-full border border-rule bg-surface-1 p-1 text-sm">
              {(
                [
                  ["rail", "Só Metrô e trem"],
                  ["bus", "Com ônibus municipal"],
                ] as const
              ).map(([v, label]) => (
                <label
                  key={v}
                  className={`cursor-pointer rounded-full px-3 py-2 text-center font-medium transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus ${
                    input.mode === v ? "bg-brand text-white shadow-sm" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  <input type="radio" name="modo" value={v} checked={input.mode === v} onChange={() => set({ mode: v })} className="sr-only" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="board border-y border-rule">
            <Stepper label="Viagens por dia" hint="Ida e volta = 2" value={input.tripsPerDay} min={1} max={20} onChange={(v) => set({ tripsPerDay: v })} />
            <Stepper label="Dias de viagem no mês" hint="Dias úteis ≈ 22" value={input.daysPerMonth} min={1} max={31} onChange={(v) => set({ daysPerMonth: v })} />
            <Stepper
              label="Viagens entre 4h e 5h35"
              hint="Tarifa do Madrugador, com Bilhete Único"
              value={input.earlyTrips}
              min={0}
              max={input.tripsPerDay}
              onChange={(v) => set({ earlyTrips: v })}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={input.student}
              onChange={(e) => set({ student: e.target.checked })}
              className="size-4 accent-[var(--brand)]"
            />
            Tenho Cartão Escolar
          </label>
        </div>

        <div className="space-y-5 p-5 sm:p-6" aria-live="polite">
          {best && (
            <div>
              <p className="text-sm text-ink-2">Mais em conta para {total} viagens no mês</p>
              <p className="mt-1 text-4xl font-semibold tracking-[-0.04em] tabular-nums text-strong sm:text-5xl">{brl(best.monthCents)}</p>
              <p className="mt-1 text-sm font-medium text-ink">{best.label}</p>
              <p className="text-sm text-ink-2">
                {brl(Math.round(best.monthCents / total))} por viagem
                {worst > best.monthCents && <> · economia de {brl(worst - best.monthCents)} sobre a opção mais cara</>}
              </p>
              {where && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={where.link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-2"
                  >
                    {where.link.label}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </a>
                  <a href="#comprar" className="inline-flex h-10 items-center rounded-full border border-rule px-4 text-sm font-medium text-ink hover:border-rule-strong hover:bg-surface-1">
                    Onde comprar e recarregar
                  </a>
                </div>
              )}
            </div>
          )}

          <ol className="board border-y border-rule">
            {options.map((o, i) => (
              <li key={o.id} className={`py-3 ${o.fits ? "" : "opacity-60"}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-strong">
                    {o.label}
                    {o.fits && i === 0 && (
                      <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-good/10 px-2 py-0.5 text-[11px] font-semibold text-good">Mais em conta</span>
                    )}
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-strong">{o.fits ? brl(o.monthCents) : "—"}</span>
                </div>
                <p className="mt-0.5 text-xs text-ink-2">{o.fits ? o.detail : o.why}</p>
                {o.fits && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-1" aria-hidden="true">
                    <div
                      className={`h-full rounded-full ${i === 0 ? "bg-good" : "bg-brand/40"}`}
                      style={{ width: `${Math.max(4, (o.monthCents / worst) * 100)}%` }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ol>

          <p className="text-xs leading-relaxed text-ink-2">
            Estimativa com as tarifas cheias publicadas; não inclui gratuidades, meia tarifa nem descontos de empresa. O Bilhete
            Fidelidade e o Madrugador valem só nos trilhos; confira prazos e regras de cada bilhete no canal oficial.
          </p>
        </div>
      </div>
    </section>
  );
}

function Stepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  const btn =
    "grid size-9 place-items-center rounded-full border border-rule text-ink transition hover:border-rule-strong hover:bg-surface-1 disabled:opacity-40 disabled:hover:bg-transparent";
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
        </label>
        <p className="text-xs text-ink-2">{hint}</p>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Menos ${label.toLowerCase()}`}>
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, Math.round(v))));
          }}
          className="h-9 w-12 rounded-lg border border-rule bg-surface text-center text-sm font-semibold tabular-nums text-strong [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Mais ${label.toLowerCase()}`}>
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
