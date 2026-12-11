import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { FARE, brl } from "@/lib/fares";

/** Atalho para a calculadora de tarifas, na coluna da página inicial. */
export function FareCard() {
  return (
    <Link href="/tarifas" className="card group block p-4">
      <p className="text-sm text-ink-2">Tarifa nos trilhos</p>
      <p className="mt-0.5 text-2xl font-semibold tracking-[-0.03em] tabular-nums text-strong">{brl(FARE.unitario)}</p>
      <p className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand">
        Calcular meu gasto do mês
        <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
      </p>
    </Link>
  );
}
