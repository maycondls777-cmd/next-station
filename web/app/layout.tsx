import type { Metadata, Viewport } from "next";
import { OfflineNotice } from "@/components/offline-status";
import { PageView } from "@/components/page-view";
import { PrivacyNotice } from "@/components/privacy-notice";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { AlertsProvider } from "@/components/alerts/alerts-provider";
import { InstallButton, ServiceWorkerRegister } from "@/components/pwa";
import { publicSupabase } from "@/lib/supabase";
import { ReportProblemButton } from "@/components/report-problem";
import { REPORT_EMAIL } from "@/lib/contact";
import { SiteNav } from "@/components/site-nav";
import { BottomNav } from "@/components/bottom-nav";
import { AgendaPopup } from "@/components/agenda-popup";
import { DonateButton, WelcomeDialog } from "@/components/support";
import { SupportNudge } from "@/components/support-nudge";
import { TributeBanner } from "@/components/tribute-banner";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "NextSampa Live", template: "%s · NextSampa Live" },
  description: "Situação das linhas do Metrô e da CPTM em tempo real, planejador de rotas e histórico de ocorrências.",
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  openGraph: { type: "website", siteName: SITE_NAME, locale: "pt_BR" },
  twitter: { card: "summary_large_image" },
  // Declarar `icons` desliga a convenção de arquivo (app/icon.svg), então
  // listamos aqui a aba (SVG + PNG) e o iPhone; o favicon.ico entra pela convenção.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "Nextsampa", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#050b1c", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-white">
          Pular para o conteúdo
        </a>
        <TributeBanner />
        <header className="sticky top-0 z-40 border-b border-rule bg-surface/92 backdrop-blur-xl backdrop-saturate-150">
          <div className="relative mx-auto flex h-14 max-w-[1600px] items-center gap-4 px-4">
            <Link href="/" aria-label="NextSampa, início" className="flex shrink-0 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-focus">
              <Wordmark />
              <span className="hidden border-l border-rule pl-3 text-xs leading-tight text-ink-2 xl:block">
                Metrô e CPTM
                <br />
                em tempo real
              </span>
            </Link>
            <SiteNav />
          </div>
        </header>
        <AlertsProvider supabase={publicSupabase()}>
          <main id="conteudo" className="w-full flex-1">{children}</main>
        </AlertsProvider>
        <footer className="border-t border-rule bg-surface-1/40 pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-xs leading-relaxed text-ink-2 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
            <div className="space-y-2">
              <Wordmark />
              <p>Metrô e CPTM em tempo real. Um projeto Next Mood Byte.</p>
              <p>
                Nextsampa é um produto da Next Mood Byte Marketing Direto LTDA
                <br />
                CNPJ 67.638.459/0001-96
              </p>
              <p>
                <Link href="/privacidade" className="text-ink underline-offset-2 hover:underline">
                  Privacidade
                </Link>
              </p>
              <InstallButton />
            </div>
            <div className="space-y-2">
              <p>
                <span className="font-semibold text-ink">Fontes.</span> Situação oficial: quadro &ldquo;Direto do Metrô&rdquo; do Metrô
                de São Paulo (linhas 1, 2, 3, 4, 5, 15 e 17), Motiva (8 e 9) e site da{" "}
                <a href="https://www.tictrens.com.br/" className="text-ink underline-offset-2 hover:underline" rel="noopener">
                  TIC Trens
                </a>{" "}
                (6, 7, 10, 11, 12 e 13), lidos a cada 2 minutos. Estações e traçados:
                Wikidata (CC0). Mapas de entorno: © colaboradores do OpenStreetMap.
              </p>
              <p>
                Encontrou um erro ou uma informação errada? Use o botão de reportar no canto da tela ou escreva para{" "}
                <a href={`mailto:${REPORT_EMAIL}`} className="text-ink underline-offset-2 hover:underline">
                  {REPORT_EMAIL}
                </a>
                .
              </p>
              <p>
                Tempo sem leitura aparece hachurado e não conta como operação normal. Avaliações de passageiros são percepções
                anônimas e não substituem a informação oficial.
              </p>
            </div>
          </div>
        </footer>
        <DonateButton />
        <ReportProblemButton />
        <WelcomeDialog />
        <AgendaPopup />
        <SupportNudge />
        <BottomNav />
        <ServiceWorkerRegister />
        <PageView />
        <OfflineNotice />
        <PrivacyNotice />
      </body>
    </html>
  );
}
