// Agenda do fim de semana perto do metrô, mostrada num aviso (popup) uma vez
// por pessoa enquanto a programação vale. Cada item foi conferido na página
// citada em `source`; o que não estava em nenhuma fonte ficou de fora.
// Ao trocar a agenda, mude `id` (para o aviso voltar a aparecer), as datas e
// os itens, e rode os testes (conferem estações, linhas e cores no cadastro).

export const AGENDA_SOURCES = {
  prefeitura: {
    label: "Prefeitura de São Paulo",
    url: "https://prefeitura.sp.gov.br/web/prefeitura-de-sao-paulo/w/natal-iluminado-tem-circo-papai-noel-e-shows-gratuitos-neste-fim-de-semana",
  },
  acidade: {
    label: "A Cidade de São Paulo",
    url: "https://www.acidadedesaopaulo.com.br/o-que-fazer-em-sp/o-que-fazer-em-sao-paulo-nos-dias-12-e-13-de-dezembro-de-2026-19-atracoes-imperdiveis-natal-shows-feiras-e-passeios-gratuitos/",
  },
  pinacoteca: {
    label: "Pinacoteca",
    url: "https://pinacoteca.org.br/programacao/tipo/exposicoes/",
  },
} as const;

export type AgendaSourceKey = keyof typeof AGENDA_SOURCES;

/** Cores oficiais das linhas usadas na agenda (as mesmas do cadastro). */
export const AGENDA_LINE_COLORS: Record<number, string> = {
  1: "#1a5ba3",
  2: "#008569",
  3: "#f04d43",
  4: "#ffd527",
  7: "#b81d64",
  11: "#e87a65",
};

export interface AgendaStation {
  id: string;
  name: string;
  lines: number[];
}

const ST = {
  se: { id: "se", name: "Sé", lines: [1, 3] },
  saoBento: { id: "sao-bento", name: "São Bento", lines: [1] },
  anhangabau: { id: "anhangabau", name: "Anhangabaú", lines: [3] },
  consolacao: { id: "consolacao", name: "Consolação", lines: [2] },
  paulista: { id: "paulista", name: "Paulista", lines: [4] },
  trianon: { id: "trianon-masp", name: "Trianon-Masp", lines: [2] },
  brigadeiro: { id: "brigadeiro", name: "Brigadeiro", lines: [2] },
  luz: { id: "luz", name: "Luz", lines: [1, 4, 7, 11] },
} satisfies Record<string, AgendaStation>;

export interface AgendaItem {
  id: string;
  title: string;
  place: string;
  /** Linhas curtas: dia e horário de cada atração. */
  when: string[];
  free: boolean;
  stations: AgendaStation[];
  sources: AgendaSourceKey[];
}

export interface AgendaGroup {
  title: string;
  items: AgendaItem[];
}

export const AGENDA = {
  id: "2026-12-11-natal-fim-de-semana",
  title: "Fim de semana perto do metrô",
  subtitle: "Natal Iluminado e programação gratuita, de sexta (11/12) a domingo (13/12).",
  /** Início e fim em horário de Brasília (-03:00). */
  startsAt: "2026-12-11T00:00:00-03:00",
  endsAt: "2026-12-13T23:59:59-03:00",
  checked: "2026-12-11",
  groups: [
    {
      title: "Centro Histórico",
      items: [
        {
          id: "praca-da-se",
          title: "Shows de Natal na Praça da Sé",
          place: "Praça da Sé",
          when: [
            "Sáb 12/12: roda de samba com Grupo Cabeça de Área às 13h; Coral SEJONG às 17h",
            "Dom 13/12: forró com Bicho de Pé às 12h30; Banda Sinfônica do Exército às 16h; Miltinho da Viola às 18h",
          ],
          free: true,
          stations: [ST.se],
          sources: ["prefeitura"],
        },
        {
          id: "antonio-prado",
          title: "Música e cinema ao ar livre na Praça Antônio Prado",
          place: "Praça Antônio Prado, em frente ao Farol Santander",
          when: [
            "Sáb 12/12: Lamerica Trio ao meio-dia; Rodrigo Aldy às 14h; Coral da GCM às 16h; Karate Kids às 18h",
            "Dom 13/12: Pagode do PH às 13h; dança FÊNIX às 14h; Coral SEJONG às 17h; Bela e os Tenores às 18h",
            "Sessões diárias de cinema ao ar livre com filmes de Natal",
          ],
          free: true,
          stations: [ST.saoBento],
          sources: ["prefeitura"],
        },
        {
          id: "patinacao",
          title: "Patinação no gelo",
          place: "Praça do Patriarca",
          when: ["Todos os dias, das 11h às 20h; indicada a partir de 6 anos"],
          free: true,
          stations: [ST.saoBento, ST.anhangabau],
          sources: ["prefeitura"],
        },
        {
          id: "olido",
          title: "Concerto de Natal da Banda Filarmônica de São Paulo",
          place: "Centro Cultural Olido",
          when: ["Dom 13/12, às 16h"],
          free: true,
          stations: [ST.anhangabau],
          sources: ["prefeitura"],
        },
      ],
    },
    {
      title: "Avenida Paulista",
      items: [
        {
          id: "mario-covas",
          title: "Circo, oficinas e Papai Noel no Parque Mário Covas",
          place: "Parque Mário Covas, Av. Paulista",
          when: [
            "Sáb 12/12 e dom 13/12, das 10h às 17h",
            "Oficinas às 10h, 11h, 13h e 15h; circo às 12h e 14h; Papai Noel chega às 17h",
          ],
          free: true,
          stations: [ST.consolacao, ST.paulista],
          sources: ["prefeitura"],
        },
        {
          id: "masp",
          title: "Shows no Vão Livre do MASP",
          place: "Vão Livre do MASP",
          when: [
            "Sempre às 18h: sex 11/12 All Colours Band; sáb 12/12 Coral Palavra Cantada; dom 13/12 Banda dos Seguranças do Metrô",
          ],
          free: true,
          stations: [ST.trianon],
          sources: ["prefeitura"],
        },
        {
          id: "japan-house",
          title: "Japan House: Pictogramas – Japão em símbolos",
          place: "Av. Paulista, 52",
          when: ["Sáb e dom, das 10h às 19h"],
          free: true,
          stations: [ST.brigadeiro],
          sources: ["acidade"],
        },
        {
          id: "itau-cultural",
          title: "Itaú Cultural: Ocupação Hector Babenco",
          place: "Av. Paulista, 149",
          when: ["Sáb das 11h às 20h; dom das 11h às 19h"],
          free: true,
          stations: [ST.brigadeiro],
          sources: ["acidade"],
        },
      ],
    },
    {
      title: "Luz",
      items: [
        {
          id: "pinacoteca",
          title: "Pinacoteca: Via Satélite – Diálogos com Nam June Paik",
          place: "Pina Contemporânea, Av. Tiradentes, 273",
          when: [
            "Sáb 12/12 e dom 13/12, das 10h às 18h (entrada até 17h)",
            "Gratuita nos dois dias: sábado e segundo domingo do mês",
          ],
          free: true,
          stations: [ST.luz],
          sources: ["pinacoteca", "acidade"],
        },
      ],
    },
  ] satisfies AgendaGroup[],
};

/** A agenda está valendo neste instante? */
export function agendaActive(now: Date = new Date()): boolean {
  const t = now.getTime();
  return t >= Date.parse(AGENDA.startsAt) && t <= Date.parse(AGENDA.endsAt);
}

export const AGENDA_SEEN_KEY = `nextsampa:agenda:${AGENDA.id}`;
