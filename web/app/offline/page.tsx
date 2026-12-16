import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, Panel } from "@/components/page-shell";
import { LastKnownStatus } from "@/components/offline-status";
import { OfflineRoutes } from "@/components/planner/offline-routes";

export const metadata: Metadata = { title: "Sem conexão", robots: { index: false } };

export default function OfflinePage() {
  return (
    <>
      <PageHero width="max-w-lg" title="Sem conexão" sub="Veja como as linhas estavam na última leitura e as suas rotas salvas. Quando o sinal voltar, a situação atual abre sozinha.">
        <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-2">
          Tentar de novo
        </Link>
      </PageHero>
      <Panel width="max-w-lg">
      <section aria-labelledby="offline-linhas" className="mb-8 space-y-3">
        <h2 id="offline-linhas" className="text-base font-semibold text-strong">
          Como estavam as linhas
        </h2>
        <LastKnownStatus />
      </section>
      <section aria-labelledby="offline-rotas" className="space-y-3">
        <h2 id="offline-rotas" className="text-base font-semibold text-strong">
          Rotas salvas neste aparelho
        </h2>
        <OfflineRoutes />
      </section>
      </Panel>
    </>
  );
}
