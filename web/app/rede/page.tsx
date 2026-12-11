import type { Metadata } from "next";
import { Suspense } from "react";
import { NetworkExplorer } from "@/components/network/network-explorer";
import { getCurrentLines, getNetwork } from "@/lib/data";
import { liveByLine } from "@/lib/network-live";
import { publicSupabase } from "@/lib/supabase";

export const metadata: Metadata = {
  title: "Mapa da rede",
  description: "Diagrama da rede metropolitana de São Paulo: Metrô, CPTM e linhas concedidas, com busca, filtros e integrações.",
  alternates: { canonical: "/rede" },
};

export default function NetworkPage({ searchParams }: PageProps<"/rede">) {
  return (
    <div className="theme-light bg-surface">
      <Suspense fallback={<NetworkSkeleton />}>
        <Network searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Network({ searchParams }: { searchParams: PageProps<"/rede">["searchParams"] }) {
  const [network, lines, params] = await Promise.all([getNetwork(), getCurrentLines(), searchParams]);
  const estacao = typeof params.estacao === "string" ? params.estacao : null;
  return <NetworkExplorer network={network} live={liveByLine(lines)} initialStation={estacao} supabase={publicSupabase()} />;
}

function NetworkSkeleton() {
  return (
    <div
      className="grid gap-0 lg:h-[calc(100dvh-57px)] lg:grid-cols-[380px_minmax(0,1fr)]"
      aria-busy="true"
      aria-label="Carregando o mapa da rede"
    >
      <div className="space-y-4 border-rule p-5 lg:border-r">
        <div className="h-6 w-64 animate-pulse rounded bg-surface-2" />
        <div className="h-10 animate-pulse rounded-lg bg-surface-2" />
        <div className="h-40 animate-pulse rounded-xl bg-surface-2" />
      </div>
      <div className="m-4 h-[62vh] animate-pulse rounded-xl bg-surface-2 lg:m-0 lg:h-auto lg:rounded-none" />
    </div>
  );
}
