// Tarifas do sistema sobre trilhos (Metrô e CPTM) e a calculadora de gasto.
//
// Valores copiados das páginas oficiais, sem estimativa:
// - CPTM, "Quadro de Tarifas" (todas as linhas abaixo, salvo indicação);
// - Metrô, "Bilhetes e cartões" (Madrugador com Vale-Transporte só nos trilhos,
//   e as regras de uso do Bilhete Único Mensal e 24 horas).
// Quando a tarifa mudar, atualize os valores e FARES_CHECKED.

export const FARES_CHECKED = "2026-12-11";

export const FARE_SOURCES = {
  cptm: { label: "CPTM · Quadro de Tarifas", url: "https://www.cptm.sp.gov.br/cptm/sua-viagem/bilhetes-e-cartoes/quadro-de-tarifas" },
  metro: { label: "Metrô · Bilhetes e cartões", url: "https://www.metro.sp.gov.br/sua-viagem/bilhetes-cartoes/" },
} as const;

/** Valores em centavos, para a conta não sofrer com ponto flutuante. */
export const FARE = {
  unitario: 540,
  bom: 540,
  m8: 4000,
  m20: 9720,
  m50: 23400,
  madrugador: 478,
  madrugadorVtTrilhos: 530,
  integrado: 938,
  integradoVt: 1132,
  madrugadorIntegrado: 834,
  madrugadorIntegradoVt: 1028,
  mensal: 26243,
  mensalIntegrado: 41113,
  dia24h: 2050,
  dia24hIntegrado: 2704,
  escolar: 270,
} as const;

export type FareRow = { label: string; cents: number; note?: string; source: keyof typeof FARE_SOURCES };
export type FareGroup = { title: string; rows: FareRow[] };

/** O quadro de tarifas, na ordem e com os nomes das fontes oficiais. */
export const FARE_TABLE: FareGroup[] = [
  {
    title: "Só trilhos (Metrô e CPTM)",
    rows: [
      { label: "Unitário – Trem Metropolitano", cents: FARE.unitario, source: "cptm" },
      { label: "Bilhete Ônibus Metropolitano – BOM", cents: FARE.bom, source: "cptm" },
      { label: "Bilhete Fidelidade M8 – 8 viagens", cents: FARE.m8, source: "cptm" },
      { label: "Bilhete Fidelidade M20 – 20 viagens", cents: FARE.m20, source: "cptm" },
      { label: "Bilhete Fidelidade M50 – 50 viagens", cents: FARE.m50, source: "cptm" },
      { label: "Tarifa do Madrugador (4h às 5h35) – Comum", cents: FARE.madrugador, note: "Não vale para bilhete QR Code.", source: "cptm" },
      { label: "Tarifa do Madrugador (4h às 5h35) – Vale-Transporte", cents: FARE.madrugadorVtTrilhos, source: "metro" },
    ],
  },
  {
    title: "Integrado com ônibus municipal de São Paulo",
    rows: [
      { label: "Integração trilhos + ônibus municipal", cents: FARE.integrado, source: "cptm" },
      { label: "Integração trilhos + ônibus municipal – Vale-Transporte", cents: FARE.integradoVt, source: "cptm" },
      { label: "Madrugador integrado (4h às 5h35) – Comum", cents: FARE.madrugadorIntegrado, note: "Não vale para bilhete QR Code.", source: "cptm" },
      { label: "Madrugador integrado (4h às 5h35) – Vale-Transporte", cents: FARE.madrugadorIntegradoVt, source: "cptm" },
    ],
  },
  {
    title: "Por tempo",
    rows: [
      { label: "Bilhete Único Mensal Comum", cents: FARE.mensal, note: "Até 10 viagens por dia, por 31 dias a partir do primeiro uso.", source: "cptm" },
      { label: "Bilhete Único Mensal Integrado (ônibus municipais de SP)", cents: FARE.mensalIntegrado, note: "Até 10 viagens por dia, por 31 dias.", source: "cptm" },
      { label: "Bilhete 24 horas Comum", cents: FARE.dia24h, source: "cptm" },
      { label: "Bilhete 24 horas Integrado (ônibus municipais de SP)", cents: FARE.dia24hIntegrado, source: "cptm" },
    ],
  },
  {
    title: "Escolar",
    rows: [{ label: "Cartão Escolar (valor por viagem)", cents: FARE.escolar, source: "cptm" }],
  },
];

export const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Limite de viagens por dia do Bilhete Único Mensal (fonte: Metrô). */
export const MONTHLY_MAX_PER_DAY = 10;
/** O Mensal vale por 31 dias a partir do primeiro uso. */
export const MONTHLY_DAYS = 31;

export type FareInput = {
  /** "rail": só Metrô e trem. "bus": cada viagem integra com ônibus municipal de SP. */
  mode: "rail" | "bus";
  tripsPerDay: number;
  daysPerMonth: number;
  /** Viagens por dia que começam entre 4h e 5h35 (Madrugador, com Bilhete Único). */
  earlyTrips: number;
  student: boolean;
};

export type FareOption = {
  id: string;
  label: string;
  detail: string;
  monthCents: number;
  /** Falso quando a opção não cobre o uso informado (ex.: mais de 10 viagens/dia no Mensal). */
  fits: boolean;
  why?: string;
};

/**
 * Menor custo para cobrir n viagens com pacotes Fidelidade e, no resto,
 * tarifa unitária. Devolve o custo e a composição ("2× M50 + 1× M8").
 */
export function fidelityPlan(n: number): { cents: number; packs: { name: string; count: number }[]; spare: number } {
  const items = [
    { name: "M50", size: 50, cents: FARE.m50 },
    { name: "M20", size: 20, cents: FARE.m20 },
    { name: "M8", size: 8, cents: FARE.m8 },
    { name: "Unitário", size: 1, cents: FARE.unitario },
  ];
  // best[k] = menor custo para ter ao menos k viagens.
  const best = new Array<number>(n + 1).fill(Infinity);
  const pick = new Array<number>(n + 1).fill(-1);
  best[0] = 0;
  for (let k = 1; k <= n; k++) {
    items.forEach((it, i) => {
      const c = best[Math.max(0, k - it.size)] + it.cents;
      if (c < best[k]) {
        best[k] = c;
        pick[k] = i;
      }
    });
  }
  const counts = new Map<string, number>();
  let k = n;
  let trips = 0;
  while (k > 0) {
    const it = items[pick[k]];
    counts.set(it.name, (counts.get(it.name) ?? 0) + 1);
    trips += it.size;
    k = Math.max(0, k - it.size);
  }
  return {
    cents: best[n],
    packs: items.filter((it) => counts.has(it.name)).map((it) => ({ name: it.name, count: counts.get(it.name)! })),
    spare: trips - n,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v || 0)));

/** As opções que valem para o uso informado, da mais barata para a mais cara. */
export function compareFares(raw: FareInput): FareOption[] {
  const trips = clamp(raw.tripsPerDay, 1, 20);
  const days = clamp(raw.daysPerMonth, 1, 31);
  const early = clamp(raw.earlyTrips, 0, trips);
  const total = trips * days;
  const opts: FareOption[] = [];

  if (raw.mode === "rail") {
    opts.push({
      id: "unitario",
      label: early > 0 ? "Tarifa unitária + Madrugador" : "Tarifa unitária",
      detail:
        early > 0
          ? `${brl(FARE.unitario)} por viagem; ${brl(FARE.madrugador)} nas que começam entre 4h e 5h35 (Bilhete Único, não QR Code)`
          : `${brl(FARE.unitario)} por viagem`,
      monthCents: days * (early * FARE.madrugador + (trips - early) * FARE.unitario),
      fits: true,
    });
    const fid = fidelityPlan(total);
    opts.push({
      id: "fidelidade",
      label: "Bilhete Fidelidade",
      detail:
        fid.packs.map((p) => `${p.count}× ${p.name}`).join(" + ") +
        (fid.spare > 0 ? ` · sobram ${fid.spare} ${fid.spare === 1 ? "viagem" : "viagens"}` : ""),
      monthCents: fid.cents,
      fits: true,
    });
    opts.push({
      id: "mensal",
      label: "Bilhete Único Mensal Comum",
      detail: `Valor fixo por ${MONTHLY_DAYS} dias, até ${MONTHLY_MAX_PER_DAY} viagens por dia`,
      monthCents: FARE.mensal,
      fits: trips <= MONTHLY_MAX_PER_DAY,
      why: trips > MONTHLY_MAX_PER_DAY ? `Passa de ${MONTHLY_MAX_PER_DAY} viagens por dia.` : undefined,
    });
    opts.push({
      id: "24h",
      label: "Bilhete 24 horas Comum",
      detail: `${brl(FARE.dia24h)} por dia de uso`,
      monthCents: days * FARE.dia24h,
      fits: true,
    });
  } else {
    opts.push({
      id: "integrado",
      label: early > 0 ? "Integração com ônibus + Madrugador" : "Integração com ônibus",
      detail:
        early > 0
          ? `${brl(FARE.integrado)} por viagem; ${brl(FARE.madrugadorIntegrado)} nas que começam entre 4h e 5h35`
          : `${brl(FARE.integrado)} por viagem (trilhos + ônibus municipal)`,
      monthCents: days * (early * FARE.madrugadorIntegrado + (trips - early) * FARE.integrado),
      fits: true,
    });
    opts.push({
      id: "mensal-integrado",
      label: "Bilhete Único Mensal Integrado",
      detail: `Valor fixo por ${MONTHLY_DAYS} dias, até ${MONTHLY_MAX_PER_DAY} viagens por dia`,
      monthCents: FARE.mensalIntegrado,
      fits: trips <= MONTHLY_MAX_PER_DAY,
      why: trips > MONTHLY_MAX_PER_DAY ? `Passa de ${MONTHLY_MAX_PER_DAY} viagens por dia.` : undefined,
    });
    opts.push({
      id: "24h-integrado",
      label: "Bilhete 24 horas Integrado",
      detail: `${brl(FARE.dia24hIntegrado)} por dia de uso`,
      monthCents: days * FARE.dia24hIntegrado,
      fits: true,
    });
  }

  if (raw.student) {
    opts.push({
      id: "escolar",
      label: "Cartão Escolar",
      detail: `${brl(FARE.escolar)} por viagem nos trilhos, dentro da cota do estudante`,
      monthCents: total * FARE.escolar,
      fits: raw.mode === "rail",
      why: raw.mode === "bus" ? "O quadro da CPTM só traz o valor nos trilhos." : undefined,
    });
  }

  return opts.sort((a, b) => Number(b.fits) - Number(a.fits) || a.monthCents - b.monthCents);
}

// ---------------------------------------------------------------------------
// Onde comprar e recarregar: só os canais que a página "Bilhetes e cartões"
// e a do Cartão Fidelidade do Metrô indicam, com os links que elas usam.
// ---------------------------------------------------------------------------

export type PurchaseChannel = {
  id: "qr" | "bilhete-unico" | "fidelidade" | "top" | "estudante";
  title: string;
  detail: string;
  link: { label: string; url: string };
};

export const PURCHASE_CHANNELS: PurchaseChannel[] = [
  {
    id: "qr",
    title: "Bilhete QR Code (unitário)",
    detail:
      "Vale uma viagem no Metrô e na CPTM. À venda no aplicativo TOP (Android e iOS), por WhatsApp, no Google Wallet, nas máquinas de autoatendimento e bilheterias das estações e em comércios credenciados. O desconto do Madrugador é só para o Bilhete Único Comum e o Vale-Transporte.",
    link: { label: "Comprar QR Code no TOP", url: "https://www.boradetop.com.br/compra-qr-code" },
  },
  {
    id: "bilhete-unico",
    title: "Bilhete Único (SPTrans)",
    detail: "Comum, Vale-Transporte, Mensal e 24 horas; é o cartão da integração com os ônibus municipais e do Madrugador.",
    link: { label: "Bilhete Único no site da SPTrans", url: "https://bilheteunico.sptrans.com.br/comum/" },
  },
  {
    id: "fidelidade",
    title: "Cartão Fidelidade (M8, M20, M50)",
    detail:
      "Compra no Posto Fidelidade da estação Sé ou no Posto Central da SPTrans (Rua Boa Vista, 274), com documento com foto: R$ 2,00 mais a recarga inicial. Recarga nas bilheterias do Metrô e nas cabines de recarga do Bilhete Único das estações.",
    link: { label: "Cartão Fidelidade no site do Metrô", url: "https://www.metro.sp.gov.br/sua-viagem/bilhetes-cartoes/cartao-fidelidade/" },
  },
  {
    id: "top",
    title: "Cartão TOP",
    detail: "Para trilhos e ônibus intermunicipais da região metropolitana, com redução tarifária no segundo embarque.",
    link: { label: "Cartão TOP", url: "https://www.boradetop.com.br/sobre-o-cartao" },
  },
  {
    id: "estudante",
    title: "Bilhete Único de Estudante",
    detail: "Meia tarifa e gratuidade para estudantes, conforme as regras da SPTrans.",
    link: { label: "Estudante no site da SPTrans", url: "https://estudante.sptrans.com.br/" },
  },
];

/** Qual canal atende cada opção da calculadora. */
export function channelFor(optionId: string): PurchaseChannel | undefined {
  const id: PurchaseChannel["id"] | undefined =
    optionId === "unitario"
      ? "qr"
      : optionId === "fidelidade"
        ? "fidelidade"
        : optionId === "escolar"
          ? "estudante"
          : ["mensal", "24h", "integrado", "mensal-integrado", "24h-integrado"].includes(optionId)
            ? "bilhete-unico"
            : undefined;
  return PURCHASE_CHANNELS.find((c) => c.id === id);
}
