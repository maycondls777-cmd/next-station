import type { Metadata } from "next";
import { Suspense } from "react";
import { StationIndex } from "@/components/station-index";
import { getNetwork } from "@/lib/data";

export const metadata: Metadata = {
  title: "Estações",
  description: "Todas as estações do Metrô e da CPTM, com as linhas e integrações de cada uma.",
  alternates: { canonical: "/estacoes" },
};

export default function StationsPage({ searchParams }: PageProps<"/estacoes">) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6">
      <h1 className="text-2xl font-bold tracking-tight text-white">Estações</h1>
      <Suspense fallback={<div className="card mt-6 h-96 animate-pulse" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/estacoes">["searchParams"] }) {
  const [params, network] = await Promise.all([searchParams, getNetwork()]);
  const q = typeof params.q === "string" ? params.q.slice(0, 60) : "";
  const stations = Object.values(network.stations)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((s) => ({ id: s.id, name: s.name, lines: s.lines }));
  const colors = Object.fromEntries(network.lines.map((l) => [l.id, l.color]));
  return <StationIndex stations={stations} colors={colors} initialQuery={q} />;
}
