// Guia do passageiro: regras e serviços copiados em palavras próprias das
// páginas oficiais das operadoras. Cada bloco aponta a sua fonte; o que não
// foi possível confirmar numa fonte oficial fica de fora e é dito na página.
// Conferido em GUIDE_CHECKED. Ao revisar, abra cada URL e compare.

export const GUIDE_CHECKED = "2026-12-11";

export const GUIDE_SOURCES = {
  metroBike: { label: "Metrô · Bicicleta no Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/bicicletas/bicicleta-metro/" },
  metroParaciclos: { label: "Metrô · Paraciclos", url: "https://www.metro.sp.gov.br/sua-viagem/bicicletas/bicicletarios/" },
  metroAnimais: { label: "Metrô · Transporte de Animais Domésticos", url: "https://www.metro.sp.gov.br/sua-viagem/transporte-animais/" },
  metroAchados: { label: "Metrô · Achados e Perdidos", url: "https://www.metro.sp.gov.br/sua-viagem/achados-perdidos/" },
  metroPreferencial: {
    label: "Metrô · Atendimento Preferencial",
    url: "https://www.metro.sp.gov.br/sua-viagem/acessibilidade/atendimento-preferencial/",
  },
  metroMulher: { label: "Metrô · Posto Avançado de Apoio à Mulher", url: "https://www.metro.sp.gov.br/sua-viagem/posto-da-mulher/" },
  motivaL4: { label: "Motiva · Guia de uso da Linha 4-Amarela", url: "https://trilhos.motiva.com.br/linha-4-amarela/guia-de-uso" },
  motivaL5: { label: "Motiva · Guia de uso da Linha 5-Lilás", url: "https://trilhos.motiva.com.br/linha-5-lilas/guia-de-uso" },
  motivaL89: { label: "Motiva · Guia de uso das Linhas 8 e 9", url: "https://trilhos.motiva.com.br/viamobilidade8e9/guia-de-uso" },
} as const;

export type GuideSource = keyof typeof GUIDE_SOURCES;

/** Um bloco de regras de uma operadora, para um conjunto de linhas. */
export interface GuideBlock {
  title: string;
  lines: number[];
  /** Parágrafo curto antes da lista, opcional. */
  lead?: string;
  items: string[];
  sources: GuideSource[];
}

export interface GuideSection {
  id: string;
  title: string;
  sub: string;
  blocks: GuideBlock[];
  /** O que não foi confirmado numa fonte oficial (dito com clareza na página). */
  missing?: string;
}

const BIKE_HOURS = "De segunda a sexta, das 10h às 16h e das 21h ao fim da operação. Sábados, domingos e feriados: o dia todo.";

export const GUIDE: GuideSection[] = [
  {
    id: "bicicletas",
    title: "Bicicleta no trem",
    sub: "Quando pode embarcar, quantas cabem e onde ficar.",
    blocks: [
      {
        title: "Metrô",
        lines: [1, 2, 3, 15],
        items: [
          BIKE_HOURS,
          "Bicicleta elétrica também é aceita.",
          "No máximo 4 bicicletas por trem, sempre no último vagão.",
          "Bicicleta dobrável vale em qualquer horário, se estiver numa capa ou bolsa e não passar de 150 × 60 × 30 cm.",
        ],
        sources: ["metroBike"],
      },
      {
        title: "Motiva",
        lines: [4, 5, 8, 9],
        lead: "Mesmo horário: de segunda a sexta, das 10h às 16h e das 21h à 0h; fins de semana e feriados, o dia todo.",
        items: [
          "Uma bicicleta por pessoa: convencional de duas rodas ou elétrica do tamanho de uma comum, limpa (sem barro, lama ou graxa).",
          "Só no último vagão, até 4 bicicletas por viagem; fique longe das portas.",
          "Escada rolante só para subir; na escada fixa, carregue a bicicleta. Elevador e esteira rolante não podem.",
          "Dentro da estação, empurre a bicicleta ao seu lado; não deixe no chão, na parede ou nos bancos.",
          "Menores de 12 anos com bicicleta precisam estar com um responsável.",
          "Nas linhas 4 e 5, a dobrável vai na capa e conta como volume, dentro do gabarito que fica perto dos bloqueios.",
          "Com o sistema anormal ou muito cheio, os funcionários podem pedir para não embarcar com a bicicleta.",
        ],
        sources: ["motivaL4", "motivaL5", "motivaL89"],
      },
    ],
    missing: "Linhas 6, 7, 10, 11, 12, 13 e 17: regras não confirmadas numa fonte oficial que conseguimos ler. Consulte a operadora.",
  },
  {
    id: "patinetes",
    title: "Patinete",
    sub: "Regras publicadas pela Motiva.",
    blocks: [
      {
        title: "Motiva",
        lines: [4, 5, 8, 9],
        items: [
          "Patinete dobrável pode ir em qualquer dia e horário, dobrado e limpo.",
          "Patinete que não dobra não pode entrar.",
        ],
        sources: ["motivaL4", "motivaL5", "motivaL89"],
      },
    ],
    missing: "As demais operadoras não publicam regra de patinete nas páginas consultadas.",
  },
  {
    id: "estacionar-bicicleta",
    title: "Onde deixar a bicicleta",
    sub: "Paraciclos e bicicletários nas estações.",
    blocks: [
      {
        title: "Metrô · paraciclos gratuitos",
        lines: [1, 2, 3, 15],
        lead: "Em 35 estações, com o seu próprio cadeado. Bicicleta deixada fora do paraciclo é recolhida.",
        items: [
          "Linha 1: Conceição, Praça da Árvore, Vila Mariana, Vergueiro-Sebrae, Japão-Liberdade, São Bento, Portuguesa-Tietê, Jardim São Paulo-Ayrton Senna e Parada Inglesa.",
          "Linha 2: Vila Prudente, Tamanduateí, Sacomã, Alto do Ipiranga, Santos-Imigrantes, Ana Rosa, Paraíso, Brigadeiro, Trianon-Masp, Sumaré e Vila Madalena.",
          "Linha 3: Corinthians-Itaquera, Artur Alvim, Guilhermina-Esperança, Vila Matilde, Penha, Carrão, Tatuapé, Belém, Bresser-Mooca, Brás, Pedro II, Sé, Anhangabaú, Santa Cecília, República, Marechal Deodoro e Palmeiras-Barra Funda.",
          "Linha 15: Oratório, São Lucas, Camilo Haddad, Vila Tolstói, Vila União, Jardim Planalto, Sapopemba, Fazenda da Juta, São Mateus e Jardim Colonial.",
        ],
        sources: ["metroParaciclos"],
      },
      {
        title: "Motiva · bicicletários",
        lines: [4, 5, 8, 9],
        lead: "Nas linhas 5, 8 e 9 é preciso fazer um cadastro no próprio bicicletário, com documento com foto.",
        items: [
          "Linha 4: Vila Sônia, São Paulo-Morumbi, Butantã, Pinheiros e Fradique Coutinho.",
          "Linha 5 (todos os dias, das 6h às 22h; até 4 dias seguidos): Alto da Boa Vista, Borba Gato, Brooklin, Campo Belo, Eucaliptos, Moema, AACD-Servidor, Hospital São Paulo e Santa Cruz.",
          "Linha 8 (todos os dias, das 4h à 0h): Jandira, Jardim Silveira, Jardim Belval, Itapevi e Engenheiro Cardoso.",
          "Linha 9 (todos os dias, das 4h à 0h): Osasco, Ceasa, Villa Lobos-Jaguaré, Cidade Universitária, Vila Olímpia, Autódromo, Jurubatuba, Primavera-Interlagos, Grajaú, Mendes-Vila Natal e João Dias.",
        ],
        sources: ["motivaL4", "motivaL5", "motivaL89", "metroParaciclos"],
      },
    ],
  },
  {
    id: "animais",
    title: "Animais de estimação",
    sub: "Quando e como levar o seu bicho.",
    blocks: [
      {
        title: "Metrô",
        lines: [1, 2, 3, 15],
        items: [
          "Não pode de segunda a sexta, das 6h às 10h e das 16h às 19h. Sábados, domingos e feriados: liberado o dia todo.",
          "Até 10 kg, numa caixa de transporte adequada e limpa, com o seu nome e telefone.",
          "Animais ferozes ou venenosos não podem.",
          "Cão-guia entra a qualquer dia e hora, inclusive em treinamento (Lei Estadual 16.930/2019).",
        ],
        sources: ["metroAnimais", "metroPreferencial"],
      },
    ],
    missing: "As páginas da Motiva e das demais operadoras consultadas não trazem regra de animais de estimação. Pergunte na estação antes de embarcar.",
  },
  {
    id: "achados-e-perdidos",
    title: "Achados e perdidos",
    sub: "Onde procurar o que ficou para trás.",
    blocks: [
      {
        title: "Metrô e linhas 4 e 6",
        lines: [1, 2, 3, 4, 6, 15],
        items: [
          "Posto central na estação Sé, de segunda a sexta, das 7h às 20h (exceto feriados). Os objetos ficam 60 dias.",
          "Documentos e objetos com nome: busca no site do Metrô ou pela Central de Informações, 0800 770 7722, todos os dias das 5h à 0h.",
        ],
        sources: ["metroAchados"],
      },
      {
        title: "Linha 5 (Motiva)",
        lines: [5],
        items: ["Estação Adolfo Pinheiro (Av. Adolfo Pinheiro, 301), de segunda a sexta, das 7h às 19h (exceto feriados). Objetos ficam até 90 dias."],
        sources: ["metroAchados"],
      },
      {
        title: "Linhas 8 e 9 (Motiva)",
        lines: [8, 9],
        items: ["Estação Osasco, de segunda a sexta, das 7h às 19h (exceto feriados). Objetos ficam até 90 dias."],
        sources: ["metroAchados"],
      },
      {
        title: "Linha 7 (TIC Trens)",
        lines: [7],
        items: ["Telefone 0800 007 0670 ou site www.tictrens.com.br."],
        sources: ["metroAchados"],
      },
      {
        title: "CPTM",
        lines: [10, 11, 12, 13],
        items: [
          "Estação Palmeiras-Barra Funda, de segunda a sexta, das 8h às 16h (exceto feriados).",
          "Telefone 0800 055 0121 ou WhatsApp (11) 99767-7030.",
        ],
        sources: ["metroAchados"],
      },
    ],
  },
  {
    id: "atendimento-preferencial",
    title: "Atendimento preferencial",
    sub: "Quem tem direito e onde há embarque preferencial.",
    blocks: [
      {
        title: "Metrô",
        lines: [1, 2, 3, 15],
        lead: "Pessoas com deficiência, com criança de colo, idosas, obesas, gestantes, com mobilidade reduzida e autistas podem comprar bilhete e passar no bloqueio sem fila, usar os elevadores e o assento preferencial.",
        items: [
          "Linha 3, das 7h às 9h, sentido Palmeiras-Barra Funda: Corinthians-Itaquera, Artur Alvim, Patriarca, Guilhermina-Esperança, Vila Matilde, Penha, Carrão, Belém e Bresser-Mooca.",
          "Linha 3, das 17h às 19h, sentido Corinthians-Itaquera: Palmeiras-Barra Funda, Marechal Deodoro, Santa Cecília, Anhangabaú e Sé.",
          "Linha 15, das 17h às 19h, sentido Jardim Colonial: Vila Prudente.",
        ],
        sources: ["metroPreferencial"],
      },
    ],
  },
  {
    id: "apoio-a-mulher",
    title: "Apoio à mulher",
    sub: "Atendimento para mulheres vítimas de violência ou importunação.",
    blocks: [
      {
        title: "Posto Avançado de Apoio à Mulher",
        lines: [1, 3],
        lead: "Serviço do Metrô com a Prefeitura de São Paulo: orientação e encaminhamento para a rede de enfrentamento à violência contra a mulher.",
        items: ["Estações Luz (Linha 1) e Santa Cecília (Linha 3), de segunda a sexta, das 8h às 17h."],
        sources: ["metroMulher"],
      },
    ],
  },
];
