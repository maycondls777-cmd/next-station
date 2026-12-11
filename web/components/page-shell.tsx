// Estrutura das páginas no estilo da referência: faixa azul-marinho com mapa
// pontilhado e o título, e o conteúdo num painel claro de canto bem
// arredondado que sobe por cima da faixa.

export function PageHero({
  kicker,
  title,
  sub,
  children,
  width = "max-w-[1440px]",
}: {
  kicker?: string;
  title?: React.ReactNode;
  sub?: React.ReactNode;
  children?: React.ReactNode;
  width?: string;
}) {
  return (
    <div className="dot-band theme-dark">
      <div className={`relative mx-auto ${width} px-5 pb-20 pt-10 sm:px-6 sm:pb-24 sm:pt-16`}>
        {kicker && <p className="text-sm font-medium text-ink-2">{kicker}</p>}
        {title && <h1 className="mt-2 text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.035em] text-balance text-strong sm:text-6xl">{title}</h1>}
        {sub && <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

export function Panel({ children, width = "max-w-[1440px]" }: { children: React.ReactNode; width?: string }) {
  return (
    <div className="panel theme-light -mt-10 sm:-mt-12">
      <div className={`mx-auto ${width} px-4 pb-20 pt-6 sm:px-6 sm:pt-8`}>{children}</div>
    </div>
  );
}
