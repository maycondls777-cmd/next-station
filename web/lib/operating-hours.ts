// Horário de funcionamento das linhas e janelas de integração gratuita, como
// publicados pelos operadores. Cada dado aponta a página de onde veio e a data
// em que foi conferido. Onde o operador não publica horário numa página que
// pudemos ler, a linha fica "sem horário publicado": nada aqui é estimado.
//
// Para atualizar: confira as páginas em SOURCES e ajuste HOURS/EXCEPTIONS/
// TRANSFERS. Os testes em tests/web/operating-hours.test.ts fixam o comportamento.

import { saoPauloClock } from "./peak.ts";

export const CHECKED_AT = "2026-12-10";

export const SOURCES = {
  metroHorarios: { label: "Metrô · Horários", url: "https://www.metro.sp.gov.br/sua-viagem/horarios/" },
  metroAviso1213: {
    label: "Metrô · aviso de 10/12/2026",
    url: "https://www.metro.sp.gov.br/2026/12/10/metro-tera-mudancas-na-operacao-das-linhas-15-prata-e-17-ouro-neste-fim-de-semana-operacao-24h-sera-mantida-nas-demais-linhas/",
  },
  motivaL4: { label: "Motiva · Linha 4-Amarela", url: "https://trilhos.motiva.com.br/linha-4-amarela/guia-de-uso" },
  motivaL5: { label: "Motiva · Linha 5-Lilás", url: "https://trilhos.motiva.com.br/linha-5-lilas/" },
  motivaL89: { label: "Motiva · Linhas 8 e 9", url: "https://trilhos.motiva.com.br/viamobilidade8e9" },
  cptmTransferencias: {
    label: "CPTM · Transferências",
    url: "https://www.cptm.sp.gov.br/cptm/sua-viagem/transferencias-e-intervalos",
  },
  cptm: { label: "CPTM", url: "https://www.cptm.sp.gov.br/" },
} as const;

export type Source = (typeof SOURCES)[keyof typeof SOURCES];

const h = (hour: number, min = 0) => hour * 60 + min;
const MIDNIGHT = h(24);

/** Dias: 0 = domingo … 6 = sábado. */
type Days = readonly number[];
const EVERY_DAY: Days = [0, 1, 2, 3, 4, 5, 6];

interface Published {
  kind: "published";
  /** Faixas por dia; um dia ausente = sem horário publicado para ele. */
  spans: { days: Days; open: number; close: number }[];
  /** Resumo legível, fiel ao texto do operador. */
  summary: string;
  notes: string[];
  source: Source;
}

interface Unpublished {
  kind: "unpublished";
  summary: string;
  source: Source | null;
}

export type LineHours = Published | Unpublished;

const METRO_NOTE =
  "Depois da 0h, cada estação ainda embarca só para viagens na mesma linha, até o seu horário de fechamento.";

const metroDaily = (extra: string[] = []): Published => ({
  kind: "published",
  spans: [{ days: EVERY_DAY, open: h(4, 40), close: MIDNIGHT }],
  summary: "Todos os dias, das 4h40 à 0h",
  notes: [...extra, METRO_NOTE],
  source: SOURCES.metroHorarios,
});

/** Madrugada de sábado para domingo 24 h (Metrô, linhas 1, 2 e 3). */
const OVERNIGHT_LINES = [1, 2, 3];
/** "em caráter experimental até janeiro de 2027": aplicamos com certeza só até o fim de 2026. */
const OVERNIGHT_CONFIRMED_UNTIL = "2027-01-01";

const UNPUBLISHED_CPTM: Unpublished = {
  kind: "unpublished",
  summary: "Horário não publicado nas páginas da CPTM que consultamos",
  source: SOURCES.cptm,
};

export const HOURS: Record<number, LineHours> = {
  1: metroDaily(["Madrugada de sábado para domingo: 24 horas, em caráter experimental até janeiro de 2027."]),
  2: metroDaily(["Madrugada de sábado para domingo: 24 horas, em caráter experimental até janeiro de 2027."]),
  3: metroDaily(["Madrugada de sábado para domingo: 24 horas, em caráter experimental até janeiro de 2027."]),
  15: metroDaily(),
  17: {
    kind: "published",
    spans: [{ days: [1, 2, 3, 4, 5, 6], open: h(6), close: h(22) }],
    summary: "Segunda a sábado, das 6h às 22h (operação transitória)",
    notes: ["O Metrô não publica horário de domingo para a Linha 17.", "Por enquanto não há cobrança de tarifa."],
    source: SOURCES.metroHorarios,
  },
  4: {
    kind: "published",
    spans: [{ days: EVERY_DAY, open: h(4, 40), close: MIDNIGHT }],
    summary: "Todos os dias, das 4h40 à 0h",
    notes: [],
    source: SOURCES.motivaL4,
  },
  5: {
    kind: "published",
    spans: [{ days: EVERY_DAY, open: h(4, 40), close: MIDNIGHT }],
    summary: "Todos os dias, das 4h40 à 0h",
    notes: [],
    source: SOURCES.motivaL5,
  },
  8: {
    kind: "published",
    spans: [{ days: EVERY_DAY, open: h(4), close: MIDNIGHT }],
    summary: "Todos os dias, das 4h à 0h",
    notes: [],
    source: SOURCES.motivaL89,
  },
  9: {
    kind: "published",
    spans: [{ days: EVERY_DAY, open: h(4), close: MIDNIGHT }],
    summary: "Todos os dias, das 4h à 0h",
    notes: [],
    source: SOURCES.motivaL89,
  },
  7: UNPUBLISHED_CPTM,
  10: UNPUBLISHED_CPTM,
  11: UNPUBLISHED_CPTM,
  12: UNPUBLISHED_CPTM,
  13: UNPUBLISHED_CPTM,
};

export function hoursOf(lineId: number): LineHours {
  return HOURS[lineId] ?? { kind: "unpublished", summary: "Horário ainda não conferido com o operador", source: null };
}

/** Mudanças pontuais anunciadas pelo operador (datas no fuso de São Paulo). */
export interface HoursException {
  lines: number[];
  /** Dia (AAAA-MM-DD) e faixa em minutos em que a linha fica FECHADA. */
  date: string;
  closedFrom: number;
  closedTo: number;
  text: string;
  source: Source;
}

export const EXCEPTIONS: HoursException[] = [
  {
    lines: [15],
    date: "2026-12-13",
    closedFrom: 0,
    closedTo: h(7),
    text: "Domingo, 13/12: estações fechadas da meia-noite às 7h.",
    source: SOURCES.metroAviso1213,
  },
];

/** Avisos datados que não mudam o horário, mas o serviço (mostrados no dia). */
export const NOTICES: { lines: number[]; date: string; text: string; source: Source }[] = [
  {
    lines: [17],
    date: "2026-12-12",
    text: "Sábado, 12/12: operação parcial, das 6h às 22h, entre Congonhas e Campo Belo; ônibus Paese entre Campo Belo e Morumbi.",
    source: SOURCES.metroAviso1213,
  },
];

export type OpenState = "open" | "closed" | "unknown";

export interface OpenInfo {
  state: OpenState;
  /** "Aberta agora", "Fechada · abre às 4h40", "Sem horário publicado"… */
  label: string;
  /** Aviso datado ativo para hoje, se houver. */
  notice: string | null;
}

function spDate(date: Date): string {
  // en-CA formata AAAA-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(date);
}

export function formatMinutes(minutes: number): string {
  const m = minutes % MIDNIGHT;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${hh}h${String(mm).padStart(2, "0")}` : `${hh}h`;
}

/** A linha está em horário de operação agora? Só responde com horário publicado. */
export function openAt(lineId: number, date: Date): OpenInfo {
  const hours = hoursOf(lineId);
  const today = spDate(date);
  const notice = NOTICES.find((n) => n.date === today && n.lines.includes(lineId))?.text ?? null;
  if (hours.kind === "unpublished") return { state: "unknown", label: "Sem horário publicado", notice };

  const { weekday, minutes } = saoPauloClock(date);

  const exception = EXCEPTIONS.find(
    (e) => e.date === today && e.lines.includes(lineId) && minutes >= e.closedFrom && minutes < e.closedTo,
  );
  if (exception) return { state: "closed", label: `Fechada · abre às ${formatMinutes(exception.closedTo)}`, notice: exception.text };

  // Madrugada de sábado para domingo nas linhas 1, 2 e 3.
  const span = hours.spans.find((s) => s.days.includes(weekday));
  if (weekday === 0 && OVERNIGHT_LINES.includes(lineId) && span && minutes < span.open) {
    if (today < OVERNIGHT_CONFIRMED_UNTIL) return { state: "open", label: "Aberta · madrugada 24 h (experimental)", notice };
    return { state: "unknown", label: "Madrugada 24 h: confirme com o Metrô", notice };
  }

  if (!span) return { state: "unknown", label: "Sem horário publicado para hoje", notice };
  if (minutes >= span.open && minutes < span.close) {
    return { state: "open", label: `Aberta · até ${formatMinutes(span.close)}`, notice };
  }
  if (minutes < span.open) return { state: "closed", label: `Fechada · abre às ${formatMinutes(span.open)}`, notice };

  // Depois do fechamento: próximo dia com horário.
  const tomorrow = (weekday + 1) % 7;
  const next = hours.spans.find((s) => s.days.includes(tomorrow));
  return {
    state: "closed",
    label: next ? `Fechada · abre amanhã às ${formatMinutes(next.open)}` : "Fechada",
    notice,
  };
}

// ---------------------------------------------------------------------------
// Integrações gratuitas
// ---------------------------------------------------------------------------

export interface TransferRule {
  /** Estações (ids do cadastro) onde a regra vale. */
  stations: string[];
  /** Linhas envolvidas; a regra aparece se a estação serve alguma delas. */
  lines: number[];
  text: string;
  source: Source;
  /** A transferência gratuita não vale em todo o horário de operação. */
  limited?: boolean;
}

const window = (weekday: string, saturday: string, sunday: string) =>
  weekday === saturday && saturday === sunday
    ? `todos os dias, ${weekday}`
    : `seg. a sex. ${weekday}; sáb. ${saturday}; dom. e feriados ${sunday}`;

const STD = "4h40 à 0h";
const SPLIT = "10h às 17h e 20h à 0h";

export const TRANSFERS: TransferRule[] = [
  {
    stations: ["se", "paraiso", "ana-rosa"],
    lines: [1, 2, 3],
    text: "Para a transferência entre as linhas 1, 2 e 3, embarque em qualquer estação dessas linhas até a 0h.",
    source: SOURCES.metroHorarios,
  },
  {
    stations: ["vila-prudente"],
    lines: [2, 15],
    text: "Transferência entre as linhas 2 e 15: passe pelas linhas de transferência até a 0h.",
    source: SOURCES.metroHorarios,
  },
  ...(
    [
      [["luz"], 4, STD, STD, STD],
      [["consolacao", "paulista"], 4, STD, STD, STD],
      [["republica"], 4, STD, STD, STD],
      [["santa-cruz"], 5, STD, STD, STD],
      [["chacara-klabin"], 5, STD, STD, STD],
      [["palmeiras-barra-funda"], 7, STD, STD, STD],
      [["palmeiras-barra-funda"], 8, STD, STD, STD],
      [["tamanduatei"], 10, STD, STD, STD],
      [["bras"], 10, STD, STD, STD],
      [["palmeiras-barra-funda"], 10, STD, STD, STD],
      [["luz"], 11, STD, STD, STD],
      [["corinthians-itaquera"], 11, SPLIT, STD, STD],
      [["tatuape"], 11, SPLIT, STD, STD],
      [["bras"], 11, STD, STD, STD],
      [["tatuape"], 12, SPLIT, STD, STD],
      [["bras"], 12, STD, STD, STD],
    ] as [string[], number, string, string, string][]
  ).map(([stations, line, wd, sat, sun]) => ({
    stations,
    lines: [line],
    text: `Bloqueio de transferência gratuita Metrô ↔ Linha ${line}: ${window(wd, sat, sun)}.`,
    source: SOURCES.metroHorarios,
    limited: wd !== STD || sat !== STD || sun !== STD,
  })),
  {
    stations: [],
    lines: [7, 10, 11, 12, 13],
    text: "Na CPTM, a transferência entre linhas é garantida para quem estiver na sua última estação de transferência até a 0h.",
    source: SOURCES.cptmTransferencias,
  },
];

/** Regras de integração que valem numa estação servida pelas linhas dadas. */
export function transfersAt(stationId: string, lines: number[]): TransferRule[] {
  return TRANSFERS.filter((t) => {
    // Regra geral da CPTM: vale onde duas linhas da CPTM se cruzam.
    if (t.stations.length === 0) return lines.filter((l) => t.lines.includes(l)).length >= 2;
    // Consolação (2) ↔ Paulista (4) são estações distintas ligadas a pé.
    return t.stations.includes(stationId);
  });
}
