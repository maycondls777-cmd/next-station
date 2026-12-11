import type { Metadata } from "next";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { FareCalculator } from "@/components/fares/fare-calculator";
import { PageHero, Panel } from "@/components/page-shell";
import { FARE, FARE_SOURCES, FARE_TABLE, FARES_CHECKED, PURCHASE_CHANNELS, brl } from "@/lib/fares";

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

          <section id="comprar" aria-labelledby="comprar-titulo" className="scroll-mt-24 space-y-5">
            <div>
              <h2 id="comprar-titulo" className="text-3xl font-semibold tracking-[-0.03em] text-strong">
                Onde comprar e recarregar
              </h2>
              <p className="mt-1 text-sm text-ink-2">Canais indicados pelo Metrô. Os links levam aos sites oficiais.</p>
            </div>
            <ul className="grid gap-4 md:grid-cols-2">
              {PURCHASE_CHANNELS.map((c) => (
                <li key={c.id} className="card flex flex-col gap-3 p-5">
                  <h3 className="text-base font-semibold text-strong">{c.title}</h3>
                  <p className="text-sm leading-relaxed text-ink">{c.detail}</p>
                  <a
                    href={c.link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
                  >
                    {c.link.label}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-2">
              Fonte: {FARE_SOURCES.metro.label} e página do Cartão Fidelidade (Metrô) · conferido em {checked}. O Nextsampa não vende
              bilhetes nem recebe pela indicação.
            </p>
          </section>

          <section id="integracao" aria-labelledby="integracao-titulo" className="scroll-mt-24 space-y-5">
            <div>
              <h2 id="integracao-titulo" className="text-3xl font-semibold tracking-[-0.03em] text-strong">
                Integração com ônibus
              </h2>
              <p className="mt-1 text-sm text-ink-2">Como pagar menos ao combinar trilhos e ônibus.</p>
            </div>
            <dl className="card board overflow-hidden p-0! text-sm">
              <div className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-6">
                <dt className="font-medium text-strong">Bilhete Único Comum</dt>
                <dd className="text-ink">
                  1 embarque nos trilhos (Metrô ou CPTM) e até 3 embarques em ônibus municipais de São Paulo diferentes em 3 horas,
                  pagando a tarifa de integração ({brl(FARE.integrado)}). O embarque nos trilhos tem de acontecer nas 2 primeiras horas.
                </dd>
              </div>
              <div className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-6">
                <dt className="font-medium text-strong">Bilhete Único Vale-Transporte</dt>
                <dd className="text-ink">
                  1 embarque nos trilhos e 1 em ônibus municipal de São Paulo em até 3 horas: {brl(FARE.integradoVt)}; no Madrugador
                  (4h às 5h35), {brl(FARE.madrugadorIntegradoVt)}.
                </dd>
              </div>
              <div className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-6">
                <dt className="font-medium text-strong">Ônibus intermunicipais</dt>
                <dd className="text-ink">
                  Linhas metropolitanas (EMTU/ARTESP) têm regras e valores próprios, que variam conforme o terminal e o cartão (como o
                  Cartão TOP, com redução no segundo embarque, ou o Bilhete Único, onde houver convênio).
                </dd>
              </div>
            </dl>
            <p className="text-xs text-ink-2">
              Fonte: {FARE_SOURCES.metro.label} e {FARE_SOURCES.cptm.label} · conferido em {checked}. Veja as{" "}
              <Link href="/estacoes" className="font-medium text-brand hover:underline">
                estações com integração com ônibus
              </Link>
              .
            </p>
          </section>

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
