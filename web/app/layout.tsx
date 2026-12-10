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
        <header className="sticky top-0 z-40 border-b border-rule bg-surface/85 backdrop-blur-lg">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
            <Link href="/" aria-label="NextSampa, início" className="rounded-md focus-visible:outline-2 focus-visible:outline-focus">
              <Wordmark />
            </Link>
            <nav className="flex items-center gap-0.5 text-sm font-medium sm:gap-1" aria-label="Principal">
              <Link href="/#linhas" className="rounded-lg px-2 py-2 text-ink-2 transition hover:text-white sm:px-3">
                Linhas
              </Link>
              <Link href="/rede" className="rounded-lg px-2 py-2 text-ink-2 transition hover:text-white sm:px-3">
                Mapa
              </Link>
              <Link
                href="/#avaliar"
                className="ml-1 rounded-lg bg-brand px-3 py-2 font-semibold text-white transition hover:bg-brand-2"
              >
                Avaliar
              </Link>
            </nav>
          </div>
        </header>
        <main id="conteudo" className="w-full flex-1">{children}</main>
        <footer className="border-t border-rule bg-surface-1/40">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-xs leading-relaxed text-ink-2 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
            <div className="space-y-2">
              <Wordmark />
              <p>Metrô e CPTM em tempo real. Um projeto Next Mood Byte.</p>
            </div>
            <div className="space-y-2">
              <p>
                <span className="font-semibold text-ink">Fontes.</span> Situação oficial: quadro &ldquo;Direto do Metrô&rdquo; do Metrô
                de São Paulo (linhas 1, 2, 3, 4, 5, 15 e 17) e Motiva (8 e 9), lidos a cada 2 minutos. Estações e traçados:
                Wikidata (CC0). Mapas de entorno: © colaboradores do OpenStreetMap.
              </p>
              <p>
                Tempo sem leitura aparece hachurado e não conta como operação normal. Avaliações de passageiros são percepções
                anônimas e não substituem a informação oficial.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
