import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero, Panel } from "@/components/page-shell";
import { StationIndex } from "@/components/station-index";
import { getNetwork } from "@/lib/data";
import { BUS_TERMINALS } from "@/lib/bus-terminals";

export const metadata: Metadata = {
  title: "Estações",
  description: "Todas as estações do Metrô e da CPTM, com as linhas e integrações de cada uma.",
  alternates: { canonical: "/estacoes" },
};

export default function StationsPage({ searchParams }: PageProps<"/estacoes">) {
  return (
    <>
      <PageHero
        width="max-w-6xl"
        kicker="Metrô e CPTM"
        title="Estações"
        sub="Todas as estações da rede, com as linhas e as integrações de cada uma."
      />
      <Panel width="max-w-6xl">
        <Suspense fallback={<div className="card h-96 animate-pulse" />}>
          <Content searchParams={searchParams} />
        </Suspense>
      </Panel>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/estacoes">["searchParams"] }) {
  const [params, network] = await Promise.all([searchParams, getNetwork()]);
  const q = typeof params.q === "string" ? params.q.slice(0, 60) : "";
  const stations = Object.values(network.stations)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((s) => ({ id: s.id, name: s.name, lines: s.lines, bus: s.id in BUS_TERMINALS }));
  const colors = Object.fromEntries(network.lines.map((l) => [l.id, l.color]));
  return <StationIndex stations={stations} colors={colors} initialQuery={q} />;
}
