import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero, Panel } from "@/components/page-shell";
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
    <>
      <PageHero
        kicker="Metrô e CPTM"
        title="Planeje sua viagem"
        sub="Até três opções de trajeto entre estações. Linhas paralisadas ficam fora do cálculo e linhas com ocorrência aparecem sinalizadas."
      />
      <Panel>
        <Suspense fallback={<div className="card h-[640px] animate-pulse" />}>
          <Planner searchParams={searchParams} />
        </Suspense>
      </Panel>
    </>
  );
}

async function Planner({ searchParams }: { searchParams: PageProps<"/rotas">["searchParams"] }) {
  const [params, network, lines] = await Promise.all([searchParams, getNetwork(), getCurrentLines()]);
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);
  return (
    <PlannerProvider network={network} initial={{ origin: one(params.origem), destination: one(params.destino) }}>
      <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="space-y-4">
          <RoutePlanner network={network} />
          <SavedRoutesCard network={network} lines={lines} />
        </div>
        <NetworkExplorer network={network} live={liveByLine(lines)} variant="compact" mapClassName="h-[480px] lg:h-[680px]" />
      </div>
    </PlannerProvider>
  );
}
