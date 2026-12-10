// Tipos da vertente Live.
//
// Este diretório (`_shared/live`) é TypeScript puro, sem APIs de Deno nem de
// Node: roda na Edge Function (Deno), no script local (Node) e nos testes
// (Vitest). Só usa `fetch`, que existe nos três.

/**
 * Situação canônica de uma linha. É o vocabulário que o banco guarda
 * (enum `line_status`) e que o motor de rotas vai consultar.
 * O texto original da fonte é sempre guardado ao lado, nunca descartado.
 */
export const LINE_STATUSES = [
  "normal", // Operação Normal
  "reduced_speed", // Velocidade Reduzida
  "partial", // Operação Parcial (trecho sem circulação)
  "paralyzed", // Paralisada
  "special", // Operação Diferenciada / Transitória / Atividade Programada
  "closed", // Operação Encerrada (fora do horário)
  "unavailable", // Dados Indisponíveis (a fonte diz que não sabe)
  "unknown", // texto que o normalizador não reconheceu
] as const;

export type LineStatus = (typeof LINE_STATUSES)[number];

/** Uma linha como veio da fonte, já limpa de HTML. */
export interface RawLineReport {
  /** Número oficial da linha (1, 2, 3, 4, 5, 15, 17...). É a chave em `lines.id`. */
  lineId: number;
  /** Nome como a fonte escreve: "Azul", "Lilás"... */
  name: string;
  /** Cor da linha, `#rrggbb` minúsculo, se a fonte informar. */
  colorHex: string | null;
  /** Texto curto da situação: "Operação Normal", "Velocidade Reduzida"... */
  statusText: string;
  /** Título do balão de detalhe: costuma ser o operador ("Metrô", "ViaQuatro"). */
  detailTitle: string | null;
  /** Descrição longa do balão: "Situação Normal", "Velocidade reduzida entre...". */
  detailText: string | null;
  /** Cor do indicador de situação, `#rrggbb` minúsculo. */
  indicatorHex: string | null;
  /** Quando a fonte diz que atualizou esta linha (ISO 8601 com fuso). */
  sourceUpdatedAt: string | null;
}

/** Linha pronta para gravar: o relato bruto + a situação canônica. */
export interface LineReport extends RawLineReport {
  status: LineStatus;
}

/** Resultado de uma leitura da fonte. */
export interface Snapshot {
  /** Identificador da fonte, gravado em `collector_runs.source`. */
  source: string;
  /** Momento em que o coletor fez a leitura (ISO 8601, UTC). */
  observedAt: string;
  /** "Atualizado: ..." do rodapé da página, se houver. */
  sourceUpdatedAt: string | null;
  lines: LineReport[];
}
