import type { Metadata } from "next";
import { Suspense } from "react";
import { NetworkExplorer } from "@/components/network/network-explorer";
import { PlannerProvider } from "@/components/planner/planner-context";
import { RoutePlanner } from "@/components/planner/route-planner";
import { SavedRoutesCard } from "@/components/planner/saved-routes-card";
import { getCurrentLines, getNetwork } from "@/lib/data";
import { liveByLine } from "@/lib/network-live";

export const metadata: Metadata = {
  title: "Rotas",
  description: "Planeje o trajeto entre duas estações do Metrô e da CPTM, considerando a situação atual das linhas.",
  alternates: { canonical: "/rotas" },
};

export default function RoutesPage({ searchParams }: PageProps<"/rotas">) {
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6">
      <h1 className="text-2xl font-bold tracking-tight text-white">Rotas</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">
        Até três opções de trajeto entre estações do Metrô e da CPTM. Linhas paralisadas ficam fora do cálculo e linhas com
        ocorrência aparecem sinalizadas.
      </p>
      <Suspense fallback={<div className="card mt-6 h-[640px] animate-pulse" />}>
        <Planner searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Planner({ searchParams }: { searchParams: PageProps<"/rotas">["searchParams"] }) {
  const [params, network, lines] = await Promise.all([searchParams, getNetwork(), getCurrentLines()]);
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);
  return (
    <PlannerProvider network={network} initial={{ origin: one(params.origem), destination: one(params.destino) }}>
      <div className="mt-6 grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="space-y-4">
          <RoutePlanner network={network} />
          <SavedRoutesCard network={network} />
        </div>
        <NetworkExplorer network={network} live={liveByLine(lines)} variant="compact" mapClassName="h-[480px] lg:h-[680px]" />
      </div>
    </PlannerProvider>
  );
}
