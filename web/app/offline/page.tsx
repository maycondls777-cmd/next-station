import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Sem conexão", robots: { index: false } };

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-bold text-white">Sem conexão</h1>
      <p className="mt-3 text-ink-2">
        A situação das linhas precisa de internet para estar certa. Assim que a conexão voltar, tente de novo.
      </p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-2">
        Tentar de novo
      </Link>
    </div>
  );
}
