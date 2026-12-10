import type { Metadata } from "next";
import Link from "next/link";
import { OfflineRoutes } from "@/components/planner/offline-routes";

export const metadata: Metadata = { title: "Sem conexão", robots: { index: false } };

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-lg space-y-8 px-4 py-14">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-white">Sem conexão</h1>
        <p className="mt-3 text-ink-2">
          A situação das linhas precisa de internet para estar certa. Suas rotas salvas continuam aqui.
        </p>
        <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-2">
          Tentar de novo
        </Link>
      </div>
      <section aria-labelledby="offline-rotas" className="space-y-3">
        <h2 id="offline-rotas" className="text-base font-semibold text-white">
          Rotas salvas neste aparelho
        </h2>
        <OfflineRoutes />
      </section>
    </div>
  );
}
