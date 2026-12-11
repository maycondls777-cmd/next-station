import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { FareCalculator } from "@/components/fares/fare-calculator";
import { PageHero, Panel } from "@/components/page-shell";
import { FARE_SOURCES, FARE_TABLE, FARES_CHECKED, brl } from "@/lib/fares";

export const metadata: Metadata = {
  title: "Tarifas e calculadora",
  description:
    "Quadro de tarifas do Metrô e da CPTM e calculadora do gasto mensal: tarifa unitária, Bilhete Fidelidade, Mensal, 24 horas, integração com ônibus e Madrugador.",
  alternates: { canonical: "/tarifas" },
};

const checked = FARES_CHECKED.split("-").reverse().join("/");

export default function FaresPage() {
  return (
    <>
      <PageHero
        width="max-w-6xl"
        kicker="Metrô e CPTM"
        title="Tarifas"
        sub={`Uma viagem nos trilhos custa ${brl(540)}. Veja quanto você gasta no mês e qual bilhete sai mais em conta para o seu uso.`}
      />
      <Panel width="max-w-6xl">
        <div className="space-y-14">
          <FareCalculator />

          <section aria-labelledby="quadro-titulo" className="space-y-5">
            <div>
              <h2 id="quadro-titulo" className="text-3xl font-semibold tracking-[-0.03em] text-strong">
                Quadro de tarifas
              </h2>
              <p className="mt-1 text-sm text-ink-2">Valores cheios publicados pelas operadoras.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {FARE_TABLE.map((g) => (
                <div key={g.title} className="card overflow-hidden p-0!">
                  <h3 className="border-b border-rule px-5 py-3.5 text-sm font-semibold text-strong">{g.title}</h3>
                  <dl className="board">
                    {g.rows.map((r) => (
                      <div key={r.label} className="flex items-baseline justify-between gap-4 px-5 py-3">
                        <dt className="text-sm text-ink">
                          {r.label}
                          {r.note && <span className="mt-0.5 block text-xs text-ink-2">{r.note}</span>}
                        </dt>
                        <dd className="shrink-0 text-sm font-semibold tabular-nums text-strong">{brl(r.cents)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-xs text-ink-2">
              {Object.values(FARE_SOURCES).map((s) => (
                <p key={s.url}>
                  Fonte:{" "}
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 underline-offset-2 hover:text-ink hover:underline"
                  >
                    {s.label}
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </a>{" "}
                  · conferido em {checked}
                </p>
              ))}
              <p>A Tarifa do Madrugador não vale para bilhetes QR Code. Gratuidades e meia tarifa seguem as regras de cada benefício.</p>
            </div>
          </section>
        </div>
      </Panel>
    </>
  );
}
