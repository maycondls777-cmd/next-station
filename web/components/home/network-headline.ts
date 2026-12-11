import type { CollectorHealth, CurrentLine } from "@/lib/types";

const STALE_MS = 10 * 60_000;

/**
 * A resposta para "como está a rede agora?", só com o que as operadoras informam.
 * `title` é a frase inteira; `lead` + `accent` são a mesma frase dividida para o
 * título em duas cores (o trecho `accent` fica em destaque, na segunda linha).
 */
export function networkHeadline(lines: CurrentLine[], health: CollectorHealth) {
  const stale =
    !health.lastOkAt || new Date(health.checkedAt).getTime() - new Date(health.lastOkAt).getTime() > STALE_MS;
  if (stale) {
    return head("warning", "question", "Sem leitura recente", "das operadoras", null);
  }
  const disrupted = lines.filter((l) => l.is_disruption && !l.is_stale);
  if (disrupted.length > 0) {
    return head(
      "warning",
      "slow",
      disrupted.length === 1 ? "1 linha com problema" : `${disrupted.length} linhas com problema`,
      "agora",
      `Atenção: ${disrupted.map((l) => `linha ${l.line_id}-${l.line_name}`).join(", ")}.`,
    );
  }
  const normal = lines.filter((l) => l.status === "normal" && !l.is_stale).length;
  const others = lines.filter((l) => l.status !== "normal" || l.is_stale);
  if (others.length === 0) {
    return head("good", "check", "Operação", "normal", `As ${lines.length} linhas monitoradas estão em operação normal.`);
  }
  return head(
    "good",
    "check",
    "Nenhuma falha",
    "na rede agora",
    `${normal} de ${lines.length} linhas em operação normal; ${others
      .map((l) => `linha ${l.line_id} ${l.is_stale ? "sem leitura" : `em ${(l.status_label ?? "").toLowerCase()}`}`)
      .join(", ")}.`,
  );
}

function head(
  tone: "good" | "warning",
  icon: "check" | "slow" | "question",
  lead: string,
  accent: string,
  sub: string | null,
) {
  return { tone, icon, lead, accent, title: `${lead} ${accent}`, sub };
}
