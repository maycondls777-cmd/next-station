import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, Panel } from "@/components/page-shell";
import { ConsentButtons } from "@/components/privacy-notice";
import { REPORT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacidade",
  description:
    "O que o Nextsampa guarda e o que não guarda: contagem anônima de visitas, sem cookies, sem conta e sem guardar seu IP.",
  alternates: { canonical: "/privacidade" },
};

// Atualize a data sempre que mudar o que é coletado.
const UPDATED = "16/12/2026";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-titulo`} className="space-y-3">
      <h2 id={`${id}-titulo`} className="text-xl font-semibold tracking-[-0.02em] text-strong">
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <PageHero
        kicker="Nextsampa"
        title="Privacidade"
        sub="O Nextsampa funciona sem conta e sem cookies. Aqui está, em linguagem simples, tudo o que guardamos e por quê."
      />
      <Panel>
        <div className="max-w-3xl space-y-10">
          <div className="card space-y-3 p-5">
            <h2 className="text-base font-semibold text-strong">Contagem anônima de visitas</h2>
            <p className="text-sm leading-relaxed text-ink-2">
              A contagem de visitas é anônima. Se preferir ficar de fora, é só escolher aqui; vale para este aparelho.
            </p>
            <ConsentButtons showCurrent />
          </div>

          <Section id="visitas" title="1. Contagem anônima de visitas">
            <p>
              Para saber quantas pessoas usam o site, registramos cada página aberta: o endereço da página (por exemplo,{" "}
              <code>/rede</code>), o dia e, na primeira página, o site de onde você veio (por exemplo, instagram.com).
            </p>
            <p>
              Para contar pessoas diferentes no mesmo dia, o servidor calcula um código a partir do seu IP e do navegador
              misturados com um valor sorteado naquele dia. O IP e o navegador <strong>não são gravados</strong>. O valor
              sorteado e os códigos são apagados no dia seguinte, então não dá para saber quem você é nem acompanhar você de um
              dia para outro. Ficam guardados só os totais: visitas por dia, por página e por site de origem.
            </p>
            <p>
              Também somamos quantas vezes o botão &ldquo;Instalar app&rdquo; é tocado e quantas instalações são concluídas,
              também só em totais por dia.
            </p>
            <p>
              Não contamos nada se você escolher &ldquo;Não contar minhas visitas&rdquo; ou se o seu navegador pede para não ser rastreado (Do Not
              Track ou Global Privacy Control).
            </p>
          </Section>

          <Section id="participacao" title="2. Quando você participa">
            <p>
              <strong>Nota do site:</strong> depois de uns 5 minutos de uso (e no máximo a cada 5 dias) pedimos uma nota de 1 a
              5. Guardamos só quantas notas de cada valor chegaram em cada dia, sem nada que identifique quem votou. O tempo de uso
              é somado só no seu navegador.
            </p>
            <p>
              <strong>Avaliações das linhas e relatos de estações:</strong> guardamos a linha ou a estação, as respostas que
              você marcou e a hora. Para evitar abuso (a mesma pessoa votando muitas vezes), guardamos também códigos que não
              revelam seu IP nem seu aparelho.
            </p>
            <p>
              <strong>Alertas no celular:</strong> se você ativar, guardamos o endereço técnico que o seu navegador gera para
              receber notificações e as linhas que você escolheu. Ao desativar os alertas, ou se o navegador cancelar a
              inscrição, ela deixa de ser usada e é removida.
            </p>
          </Section>

          <Section id="aparelho" title="3. O que fica só no seu aparelho">
            <p>
              Rotas salvas, linhas escolhidas para alertas, preferências (como a animação dos trens) e as suas escolhas nos
              avisos ficam no armazenamento do seu navegador. Elas não são enviadas para nós. Para apagar, limpe os dados do
              site nas configurações do navegador.
            </p>
          </Section>

          <Section id="terceiros" title="4. Serviços de terceiros">
            <p>
              O site é hospedado na Vercel e os dados ficam no Supabase. Os mapas usam o OpenFreeMap e o OpenStreetMap; ao abrir
              um mapa, o seu navegador busca as imagens diretamente nesses serviços. Não usamos anúncios nem ferramentas de
              rastreamento de terceiros.
            </p>
          </Section>

          <Section id="contato" title="5. Contato e seus direitos">
            <p>
              O Nextsampa é um produto da Next Mood Byte Marketing Direto LTDA (CNPJ 67.638.459/0001-96). Dúvidas ou pedidos
              sobre seus dados, conforme a LGPD:{" "}
              <a href={`mailto:${REPORT_EMAIL}`} className="font-medium text-brand-2 underline-offset-2 hover:underline">
                {REPORT_EMAIL}
              </a>
              .
            </p>
            <p className="text-xs">Atualizado em {UPDATED}.</p>
          </Section>

          <p className="text-sm">
            <Link href="/" className="font-medium text-brand-2 underline-offset-2 hover:underline">
              Voltar ao início
            </Link>
          </p>
        </div>
      </Panel>
    </>
  );
}
