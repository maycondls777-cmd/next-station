import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "NextSampa Live", template: "%s · NextSampa Live" },
  description: "Situação das linhas do Metrô de São Paulo e das linhas 8 e 9 em tempo real, com o histórico de ocorrências.",
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  openGraph: { type: "website", siteName: SITE_NAME, locale: "pt_BR" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-white">
          Pular para o conteúdo
        </a>
        <header className="sticky top-0 z-40 border-b border-rule/80 bg-surface/75 backdrop-blur-xl">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
            <Link href="/" aria-label="NextSampa, início">
              <Wordmark />
            </Link>
            <nav className="flex items-center gap-1 text-sm" aria-label="Principal">
              <Link href="/#situacao" className="rounded-lg px-2.5 py-1.5 text-ink-2 transition hover:bg-surface-2 hover:text-ink">
                Situação
              </Link>
              <Link href="/rede" className="rounded-lg px-2.5 py-1.5 text-ink-2 transition hover:bg-surface-2 hover:text-ink">
                Mapa
              </Link>
              <Link
                href="/#avaliacoes"
                className="ml-1 rounded-lg bg-brand px-3 py-1.5 font-medium text-white shadow-[0_6px_18px_-6px_var(--brand-glow)] transition hover:bg-brand-2"
              >
                Avaliar
              </Link>
            </nav>
          </div>
        </header>
        <main id="conteudo" className="w-full flex-1">{children}</main>
        <footer className="border-t border-rule">
          <div className="mx-auto max-w-6xl space-y-2 px-4 py-8 text-xs text-ink-2">
            <p className="text-[11px] uppercase tracking-[0.25em] text-ink-2/80">NextSampa · Next Mood Byte</p>
            <p>
            Fontes: quadro &ldquo;Direto do Metrô&rdquo; do site do Metrô de São Paulo (linhas 1, 2, 3, 4, 5, 15 e 17) e
            situação das linhas da Motiva (8 e 9), lidos a cada 2 minutos. Tempo sem leitura aparece hachurado e não
            conta como operação normal. Estações e traçados: Wikidata (CC0). Mapas de entorno: © colaboradores do OpenStreetMap. Avaliações de passageiros
            são percepções anônimas e não substituem a informação oficial.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
