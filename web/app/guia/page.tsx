import type { Metadata } from "next";
import { ArrowUpRight, Bike, Dog, HandHeart, Info, PackageSearch, ParkingSquare, Scooter, UsersRound, type LucideIcon } from "lucide-react";
import { PageHero, Panel } from "@/components/page-shell";
import { MetroPathToc } from "@/components/ui/metro-path-toc";
import { NotchedCard } from "@/components/ui/notched-card";
import { LineBadge } from "@/components/status";
import { getNetwork } from "@/lib/data";
import { GUIDE, GUIDE_CHECKED, GUIDE_SOURCES } from "@/lib/passenger-guide";

export const metadata: Metadata = {
  title: "Guia do passageiro",
  description:
    "Regras do Metrô e da Motiva para levar bicicleta, patinete e animais, onde deixar a bicicleta, achados e perdidos, atendimento preferencial e apoio à mulher, com link para cada fonte oficial.",
  alternates: { canonical: "/guia" },
};

const ICONS: Record<string, LucideIcon> = {
  bicicletas: Bike,
  patinetes: Scooter,
  "estacionar-bicicleta": ParkingSquare,
  animais: Dog,
  "achados-e-perdidos": PackageSearch,
  "atendimento-preferencial": UsersRound,
  "apoio-a-mulher": HandHeart,
};

const checked = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" }).format(new Date(GUIDE_CHECKED));

export default async function GuidePage() {
  const network = await getNetwork();
  const colors = Object.fromEntries(network.lines.map((l) => [l.id, l.color]));

  return (
    <>
      <PageHero
        width="max-w-6xl"
        kicker="Metrô e trens metropolitanos"
        title="Guia do passageiro"
        sub="Bicicleta, patinete, animais, achados e perdidos e atendimento preferencial: as regras de cada operadora, resumidas e com o link da fonte oficial."
      >
        <nav aria-label="Assuntos do guia" className="mt-8">
          <ul className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-7">
            {GUIDE.map((s) => {
              const Icon = ICONS[s.id] ?? Info;
              return (
                <li key={s.id} className="w-40 shrink-0 snap-start sm:w-auto">
                  <NotchedCard
                    href={`#${s.id}`}
                    title={s.title}
                    size="sm"
                    coverClassName="bg-gradient-to-br from-[#13265a] to-[#0a1430] ring-1 ring-inset ring-white/10"
                    cover={
                      <>
                        <Icon
                          aria-hidden="true"
                          strokeWidth={1.5}
                          className="absolute -left-3 -top-3 size-24 text-[#4d8dff] opacity-[0.12] transition-transform duration-500 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                        />
                        <span aria-hidden="true" className="absolute left-3 top-3 grid size-10 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15 backdrop-blur-sm">
                          <Icon className="size-5 text-[#7fb0ff]" aria-hidden="true" />
                        </span>
                      </>
                    }
                  />
                </li>
              );
            })}
          </ul>
        </nav>
      </PageHero>
      <Panel width="max-w-6xl">
        <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-10">
          <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
            <MetroPathToc items={GUIDE.map((s) => ({ id: s.id, label: s.title }))} title="Neste guia" />
          </aside>
          <div className="space-y-14">
          {GUIDE.map((section) => {
            const Icon = ICONS[section.id] ?? Info;
            return (
              <section key={section.id} id={section.id} aria-labelledby={`${section.id}-titulo`} className="scroll-mt-24 space-y-5">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand-2">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 id={`${section.id}-titulo`} className="text-balance text-3xl font-semibold tracking-[-0.03em] text-strong">
                      {section.title}
                    </h2>
                    <p className="mt-1 text-sm text-ink-2">{section.sub}</p>
                  </div>
                </div>

                <div className={`grid gap-4 ${section.blocks.length > 1 ? "lg:grid-cols-2" : ""}`}>
                  {section.blocks.map((b) => (
                    <article key={b.title} className="card flex flex-col gap-3 p-5">
                      <header className="flex flex-wrap items-center gap-2">
                        <h3 className="mr-1 text-base font-semibold text-strong">{b.title}</h3>
                        <span className="flex flex-wrap gap-1" aria-label={`Linhas ${b.lines.join(", ")}`}>
                          {b.lines.map((id) => (colors[id] ? <LineBadge key={id} id={id} color={colors[id]} size="sm" /> : null))}
                        </span>
                      </header>
                      {b.lead && <p className="text-sm leading-relaxed text-ink">{b.lead}</p>}
                      <ul className="space-y-2 text-sm leading-relaxed text-ink">
                        {b.items.map((item) => (
                          <li key={item} className="flex gap-2.5">
                            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-2" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-auto flex flex-wrap gap-x-3 gap-y-1 border-t border-rule pt-3 text-xs text-ink-2">
                        <span>Fonte:</span>
                        {b.sources.map((k) => (
                          <a
                            key={k}
                            href={GUIDE_SOURCES[k].url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-medium text-brand hover:underline"
                          >
                            {GUIDE_SOURCES[k].label}
                            <ArrowUpRight className="size-3" aria-hidden="true" />
                          </a>
                        ))}
                      </p>
                    </article>
                  ))}
                </div>

                {section.missing && (
                  <p className="flex items-start gap-2 rounded-xl border border-rule bg-surface-1 px-4 py-3 text-sm text-ink-2">
                    <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    {section.missing}
                  </p>
                )}
              </section>
            );
          })}

          <p className="text-xs text-ink-2">
            Resumo feito pelo Nextsampa a partir das páginas oficiais, conferidas em {checked}. As regras podem mudar: na dúvida, vale o
            aviso da estação e o canal da operadora. O Nextsampa não tem vínculo com o Metrô, a Motiva, a CPTM ou outras operadoras.
          </p>
          </div>
        </div>
      </Panel>
    </>
  );
}
