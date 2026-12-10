import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Next Station Live", template: "%s · Next Station Live" },
  description: "Situação das linhas do Metrô de São Paulo e das linhas 8 e 9 em tempo real, com o histórico de ocorrências.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-rule bg-surface-1">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              Next Station <span className="text-ink-2">Live</span>
            </Link>
            <nav className="flex items-center gap-5 text-sm" aria-label="Principal">
              <Link href="/" className="text-ink-2 hover:text-ink">
                Situação
              </Link>
              <Link href="/rede" className="text-ink-2 hover:text-ink">
                Mapa da rede
              </Link>
              <span className="hidden text-xs uppercase tracking-widest text-ink-2 sm:inline">Next Mood Byte</span>
            </nav>
          </div>
        </header>
        <main className="w-full flex-1">{children}</main>
        <footer className="border-t border-rule">
          <div className="mx-auto max-w-5xl px-4 py-6 text-xs text-ink-2">
            Fontes: quadro &ldquo;Direto do Metrô&rdquo; do site do Metrô de São Paulo (linhas 1, 2, 3, 4, 5, 15 e 17) e
            situação das linhas da Motiva (8 e 9), lidos a cada 2 minutos. Tempo sem leitura aparece hachurado e não
            conta como operação normal. Estações e traçados: Wikidata (CC0).
          </div>
        </footer>
      </body>
    </html>
  );
}
