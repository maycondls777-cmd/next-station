// Estações com integração a terminal de ônibus, segundo a página oficial de
// cada estação (Metrô, Motiva/ViaMobilidade e CPTM). Só entra o que a página
// diz; estação sem menção fica de fora, mesmo que haja ônibus por perto.
// "Integração tarifada" = paga-se a tarifa do ônibus (com Bilhete Único há
// valor de integração; veja /tarifas).
//
// Limite conhecido: o site da CPTM bloqueia leitura automática, então das
// linhas 7, 10, 11, 12 e 13 só está aqui o que foi conferido (Mauá) e o que a
// equipe informou, marcado como tal.

export const BUS_CHECKED = "2026-12-11";

/**
 * `url: null` = informação passada pela equipe do Nextsampa, ainda sem página
 * oficial conferida; o site mostra isso ao lado do texto.
 */
export type BusTerminal = { text: string; source: { label: string; url: string | null } };

const TEAM = { label: "equipe Nextsampa (sem página oficial conferida)", url: null };

export const BUS_TERMINALS: Record<string, BusTerminal[]> = {
  "ana-rosa": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-ana-rosa" } },
  ],
  "armenia": [
    { text: "Terminal de Ônibus Intermunicipal e Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-armenia" } },
  ],
  "jabaquara": [
    { text: "Terminal de Ônibus Urbano e acesso ao Terminal Intermunicipal do Jabaquara.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-jabaquara" } },
  ],
  "parada-inglesa": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-parada-inglesa" } },
  ],
  "portuguesa-tiete": [
    { text: "Terminal de Ônibus Urbano e Terminal Rodoviário Tietê.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-portuguesa-tiete" } },
  ],
  "santa-cruz": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-santa-cruz" } },
  ],
  "santana": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-santana" } },
  ],
  "tucuruvi": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-tucuruvi" } },
  ],
  "vila-mariana": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-1-azul/estacao-vila-mariana" } },
  ],
  "sacoma": [
    { text: "Terminal Sacomã da SPTrans e Expresso Tiradentes, por passarela sobre a rua Bom Pastor.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-2-verde/estacao-sacoma" } },
  ],
  "artur-alvim": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-artur-alvim" } },
  ],
  "palmeiras-barra-funda": [
    { text: "Terminal de Ônibus Urbano e Terminal Rodoviário Palmeiras-Barra Funda.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-barra-funda" } },
    { text: "Terminal de Ônibus Urbano e Terminal Rodoviário (integração tarifada).", source: { label: "ViaMobilidade · Linha 8-Diamante", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-8---diamante/palmeiras-barra-funda" } },
  ],
  "belem": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-belem" } },
  ],
  "carrao": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-carrao" } },
  ],
  "corinthians-itaquera": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-itaquera" } },
  ],
  "patriarca-vila-re": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-patriarca" } },
  ],
  "penha": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-penha" } },
  ],
  "tatuape": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-tatuape" } },
  ],
  "vila-matilde": [
    { text: "Terminal de Ônibus Urbano.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-3-vermelha/estacao-vila-matilde" } },
  ],
  "chucri-zaidan": [
    { text: "Estação de transferência de ônibus da SPTrans.", source: { label: "Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/linhas-estacoes/linha-17-ouro/estacao-chucri-zaidan" } },
  ],
  "butanta": [
    { text: "Terminal de ônibus da SPTrans (integração tarifada).", source: { label: "Motiva · Linha 4-Amarela", url: "https://trilhos.motiva.com.br/linha-4-amarela/estacoes/butanta" } },
  ],
  "sao-paulo-morumbi": [
    { text: "Terminal de ônibus integrado (integração tarifada).", source: { label: "Motiva · Linha 4-Amarela", url: "https://trilhos.motiva.com.br/linha-4-amarela/estacoes/morumbi" } },
  ],
  "pinheiros": [
    { text: "Terminal Pinheiros (integração tarifada).", source: { label: "Motiva · Linha 4-Amarela", url: "https://trilhos.motiva.com.br/linha-4-amarela/estacoes/pinheiros" } },
  ],
  "vila-sonia": [
    { text: "Terminal de ônibus integrado (integração tarifada).", source: { label: "Motiva · Linha 4-Amarela", url: "https://trilhos.motiva.com.br/linha-4-amarela/estacoes/vila-sonia" } },
  ],
  "campo-limpo": [
    { text: "Terminal de ônibus que atende Embu das Artes e Taboão da Serra (integração tarifada).", source: { label: "Motiva · Linha 5-Lilás", url: "https://trilhos.motiva.com.br/linha-5-lilas/estacoes/campo-limpo" } },
  ],
  "giovanni-gronchi": [
    { text: "Terminal João Dias, por passarela (integração tarifada).", source: { label: "Motiva · Linha 5-Lilás", url: "https://trilhos.motiva.com.br/linha-5-lilas/estacoes/giovanni-gronchi" } },
  ],
  "largo-treze": [
    { text: "Terminal de ônibus (integração tarifada).", source: { label: "Motiva · Linha 5-Lilás", url: "https://trilhos.motiva.com.br/linha-5-lilas/estacoes/largo-treze" } },
  ],
  "barueri": [
    { text: "Terminal de Ônibus Urbano (integração tarifada).", source: { label: "ViaMobilidade · Linha 8-Diamante", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-8---diamante/barueri" } },
  ],
  "carapicuiba": [
    { text: "Terminal de Ônibus Urbano (integração tarifada).", source: { label: "ViaMobilidade · Linha 8-Diamante", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-8---diamante/carapicuiba" } },
  ],
  "jandira": [
    { text: "Terminal de Ônibus Urbano (integração tarifada).", source: { label: "ViaMobilidade · Linha 8-Diamante", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-8---diamante/jandira" } },
  ],
  "jardim-silveira": [
    { text: "Terminal de Ônibus Urbano (integração tarifada).", source: { label: "ViaMobilidade · Linha 8-Diamante", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-8---diamante/jardim-silveira" } },
  ],
  "lapa": [
    { text: "Terminal de Ônibus Urbano (integração tarifada).", source: { label: "ViaMobilidade · Linha 8-Diamante", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-8---diamante/lapa" } },
  ],
  "osasco": [
    { text: "Terminal de Ônibus Urbano, Terminal Rodoviário e Terminal Interurbano de Ônibus (integração tarifada).", source: { label: "ViaMobilidade · Linha 8-Diamante", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-8---diamante/osasco" } },
  ],
  "berrini": [
    { text: "Terminal Urbano de Ônibus (integração tarifada).", source: { label: "ViaMobilidade · Linha 9-Esmeralda", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-9---esmeralda/berrini" } },
  ],
  "grajau": [
    { text: "Terminal Grajaú (integração tarifada).", source: { label: "ViaMobilidade · Linha 9-Esmeralda", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-9---esmeralda/grajau" } },
  ],
  "hebraica-reboucas": [
    { text: "Terminal Urbano de Ônibus (integração tarifada).", source: { label: "ViaMobilidade · Linha 9-Esmeralda", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-9---esmeralda/hebraica-reboucas" } },
  ],
  "jurubatuba": [
    { text: "Terminal Urbano de Ônibus (integração tarifada).", source: { label: "ViaMobilidade · Linha 9-Esmeralda", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-9---esmeralda/jurubatuba-senac" } },
  ],
  "santo-amaro": [
    { text: "Terminal Urbano de Ônibus (integração tarifada).", source: { label: "ViaMobilidade · Linha 9-Esmeralda", url: "https://trilhos.motiva.com.br/viamobilidade8e9/linha-9---esmeralda/santo-amaro" } },
  ],
  "maua": [
    { text: "Terminal Urbano de ônibus.", source: { label: "CPTM", url: "https://www.cptm.sp.gov.br/cptm/sua-viagem/linhas-e-estacoes/maua" } },
  ],
};

// Informados pela equipe do Nextsampa (11/12/2026). A página oficial da
// Linha 5 sobre Capão Redondo fala só em pontos de ônibus próximos.
Object.assign(BUS_TERMINALS, {
  "capao-redondo": [{ text: "Terminal metropolitano, com ônibus intermunicipais e linhas municipais nas proximidades.", source: TEAM }],
  "vila-prudente": [{ text: "Terminal de ônibus junto às linhas 2-Verde e 15-Prata.", source: TEAM }],
  tamanduatei: [{ text: "Integração com linhas de ônibus da região.", source: TEAM }],
} satisfies Record<string, BusTerminal[]>);

// Informados pela equipe do Nextsampa (15/12/2026). As páginas oficiais das
// estações (Metrô e ViaMobilidade) não citam terminal; o site da SPTrans bloqueia
// leitura automática, então seguem marcados como da equipe.
Object.assign(BUS_TERMINALS, {
  "sao-mateus": [{ text: "Terminal urbano e metropolitano São Mateus.", source: TEAM }],
  varginha: [{ text: "Terminal de ônibus integrado à estação, com linhas para Jardim Varginha, Marsilac, Colônia e Parelheiros.", source: TEAM }],
} satisfies Record<string, BusTerminal[]>);

export function busTerminalsAt(stationId: string): BusTerminal[] {
  return BUS_TERMINALS[stationId] ?? [];
}
