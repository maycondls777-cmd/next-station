import type { CollectorHealth, CurrentLine } from "@/lib/types";

const STALE_MS = 10 * 60_000;

/** A resposta para "como está a rede agora?", só com o que as operadoras informam. */
export function networkHeadline(lines: CurrentLine[], health: CollectorHealth) {
  const stale =
    !health.lastOkAt || new Date(health.checkedAt).getTime() - new Date(health.lastOkAt).getTime() > STALE_MS;
  if (stale) {
    return { tone: "warning" as const, icon: "question" as const, title: "Sem leitura recente das operadoras", sub: null };
  }
  const disrupted = lines.filter((l) => l.is_disruption && !l.is_stale);
  if (disrupted.length > 0) {
    return {
      tone: "warning" as const,
      icon: "slow" as const,
      title: disrupted.length === 1 ? "1 linha com problema agora" : `${disrupted.length} linhas com problema agora`,
      sub: `Atenção: ${disrupted.map((l) => `linha ${l.line_id}-${l.line_name}`).join(", ")}.`,
    };
  }
  const normal = lines.filter((l) => l.status === "normal" && !l.is_stale).length;
  const others = lines.filter((l) => l.status !== "normal" || l.is_stale);
  return {
    tone: "good" as const,
    icon: "check" as const,
    title: others.length === 0 ? "Operação normal" : "Nenhuma falha na rede agora",
    sub:
      others.length === 0
        ? `As ${lines.length} linhas monitoradas estão em operação normal.`
        : `${normal} de ${lines.length} linhas em operação normal; ${others
            .map((l) => `linha ${l.line_id} ${l.is_stale ? "sem leitura" : `em ${(l.status_label ?? "").toLowerCase()}`}`)
            .join(", ")}.`,
  };
}
