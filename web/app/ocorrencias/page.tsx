import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertsCard } from "@/components/home/alerts-card";
import { IncidentList } from "@/components/incident-list";
import { getCurrentLines, getNetwork, getRecentIncidents } from "@/lib/data";

export const metadata: Metadata = {
  title: "Ocorrências",
  description: "Falhas em andamento e o histórico recente de ocorrências nas linhas do Metrô e da CPTM.",
  alternates: { canonical: "/ocorrencias" },
};

export default function IncidentsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6">
      <h1 className="text-2xl font-bold tracking-tight text-white">Ocorrências</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">
        Situação oficial informada pelas operadoras, registrada pelo NextSampa a cada 2 minutos.
      </p>
      <Suspense fallback={<div className="card mt-6 h-96 animate-pulse" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const [lines, network, incidents] = await Promise.all([getCurrentLines(), getNetwork(), getRecentIncidents(60)]);
  const byId = Object.fromEntries(network.lines.map((l) => [l.id, { name: l.name, color: l.color }]));
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-20 lg:self-start">
        <AlertsCard lines={lines} />
      </div>
      <section aria-labelledby="hist-titulo" className="min-w-0 space-y-3">
        <h2 id="hist-titulo" className="text-lg font-semibold text-white">
          Histórico recente
        </h2>
        {incidents.length === 0 ? (
          <p className="card px-4 py-6 text-sm text-ink-2">Nenhuma falha registrada até agora.</p>
        ) : (
          <IncidentList incidents={incidents} lines={byId} />
        )}
      </section>
    </div>
  );
}
