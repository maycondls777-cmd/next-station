// Dados do mapa interativo (components/ui/metro-map-gallery): linhas 1 a 5 do
// Metrô com estações principais, em ordem ao longo da linha. O mapa é
// esquemático: o traçado é do componente, não a geografia real.
//
// A tabela `stations` (vertente Route) ainda não existe; quando existir, esta
// lista sai daqui e passa a vir do banco.

import type { MetroLine, MetroStation } from "@/components/ui/metro-map-gallery";
import { formatTime } from "./format";
import { STATUS, type Tone } from "./status";
import type { CurrentLine } from "./types";

interface StationSeed {
  name: string;
  /** Integrações com as outras linhas do mapa (e com a 9, que o quadro cobre). */
  note?: string;
}

const MAP_LINES: { id: number; name: string; stations: StationSeed[] }[] = [
  {
    id: 1,
    name: "Azul",
    stations: [
      { name: "Tucuruvi", note: "Terminal norte da linha." },
      { name: "Santana" },
      { name: "Luz", note: "Integração com a Linha 4-Amarela." },
      { name: "Sé", note: "Integração com a Linha 3-Vermelha." },
      { name: "Paraíso", note: "Integração com a Linha 2-Verde." },
      { name: "Santa Cruz", note: "Integração com a Linha 5-Lilás." },
      { name: "Jabaquara", note: "Terminal sul da linha." },
    ],
  },
  {
    id: 2,
    name: "Verde",
    stations: [
      { name: "Vila Madalena", note: "Terminal oeste da linha." },
      { name: "Consolação", note: "Ligada à estação Paulista, da Linha 4-Amarela." },
      { name: "Paraíso", note: "Integração com a Linha 1-Azul." },
      { name: "Chácara Klabin", note: "Integração com a Linha 5-Lilás." },
      { name: "Vila Prudente", note: "Terminal leste da linha." },
    ],
  },
  {
    id: 3,
    name: "Vermelha",
    stations: [
      { name: "Palmeiras-Barra Funda", note: "Terminal oeste da linha." },
      { name: "República", note: "Integração com a Linha 4-Amarela." },
      { name: "Sé", note: "Integração com a Linha 1-Azul." },
      { name: "Brás" },
      { name: "Tatuapé" },
      { name: "Corinthians-Itaquera", note: "Terminal leste da linha." },
    ],
  },
  {
    id: 4,
    name: "Amarela",
    stations: [
      { name: "Luz", note: "Integração com a Linha 1-Azul." },
      { name: "República", note: "Integração com a Linha 3-Vermelha." },
      { name: "Paulista", note: "Ligada à estação Consolação, da Linha 2-Verde." },
      { name: "Pinheiros", note: "Integração com a Linha 9-Esmeralda." },
      { name: "Butantã" },
      { name: "Vila Sônia", note: "Terminal oeste da linha." },
    ],
  },
  {
    id: 5,
    name: "Lilás",
    stations: [
      { name: "Capão Redondo", note: "Terminal sul da linha." },
      { name: "Santo Amaro", note: "Integração com a Linha 9-Esmeralda." },
      { name: "Brooklin" },
      { name: "Santa Cruz", note: "Integração com a Linha 1-Azul." },
      { name: "Chácara Klabin", note: "Terminal da linha; integração com a Linha 2-Verde." },
    ],
  },
];

export const METRO_MAP_LINES: MetroLine[] = MAP_LINES.map((line, i) => ({
  name: line.name,
  tone: (i + 1) as MetroLine["tone"],
}));

// Cores da placa: as mesmas da paleta de status (globals.css), fixas porque a
// imagem não enxerga as variáveis CSS da página.
const TONE_HEX: Record<Tone, string> = {
  good: "#0aac23",
  warning: "#fbb315",
  serious: "#f18a59",
  critical: "#dc3c3d",
  neutral: "#8a8a86",
  muted: "#8a8a86",
};
const LINE_HEX: Record<number, string> = { 1: "#171796", 2: "#007a5e", 3: "#ed2e38", 4: "#fcc540", 5: "#76509b" };

const xml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Nome em até duas linhas: quebra no hífen ("Palmeiras-" / "Barra Funda") ou no espaço do meio. */
function splitName(name: string): string[] {
  if (name.length <= 11) return [name];
  const hyphen = name.indexOf("-");
  if (hyphen > 0) return [name.slice(0, hyphen + 1), name.slice(hyphen + 1)];
  const spaces = [...name.matchAll(/ /g)].map((m) => m.index ?? 0);
  const mid = spaces.sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2))[0];
  return mid ? [name.slice(0, mid), name.slice(mid + 1)] : [name];
}

/**
 * Placa da estação em SVG: cor e número da linha, nome, situação atual da linha.
 * O componente recorta a imagem (object-cover) em molduras de proporções
 * diferentes (cartão 16:11, balão quadrado, janela mais alta), então todo o
 * conteúdo fica centralizado na faixa x 60–260, que nunca é cortada.
 */
function stationSign(lineId: number, lineName: string, station: string, statusLabel: string, tone: Tone): string {
  const color = LINE_HEX[lineId] ?? "#888888";
  const bandInk = lineId === 4 ? "#191919" : "#ffffff";
  const rows = splitName(station);
  const size = rows.some((row) => row.length > 11) ? 24 : 28;
  const nameY = rows.length === 1 ? [126] : [108, 142];
  const font = `font-family="Helvetica, Arial, sans-serif"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="320" height="220">
<rect width="320" height="220" fill="#1d1d1b"/>
<rect width="320" height="48" fill="${color}"/>
<circle cx="160" cy="48" r="20" fill="#1d1d1b"/><circle cx="160" cy="48" r="16" fill="${color}"/>
<text x="160" y="55" text-anchor="middle" ${font} font-size="19" font-weight="700" fill="${bandInk}">${lineId}</text>
<text x="160" y="25" text-anchor="middle" ${font} font-size="12" font-weight="600" fill="${bandInk}" letter-spacing="1">LINHA ${lineId}-${xml(lineName.toUpperCase())}</text>
${rows.map((row, i) => `<text x="160" y="${nameY[i]}" text-anchor="middle" ${font} font-size="${size}" font-weight="700" fill="#ffffff">${xml(row)}</text>`).join("")}
<rect x="62" y="168" width="196" height="26" rx="13" fill="#2b2b29"/>
<circle cx="80" cy="181" r="6" fill="${TONE_HEX[tone]}"/>
<text x="168" y="186" text-anchor="middle" ${font} font-size="13" fill="#e6e6e3">${xml(statusLabel)}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Estações do mapa com a situação atual de cada linha (do mesmo dado do quadro). */
export function buildMetroMapItems(current: CurrentLine[]): MetroStation[] {
  return MAP_LINES.flatMap((line, lineIndex) => {
    const live = current.find((l) => l.line_id === line.id);
    const fresh = live && !live.is_stale && live.status;
    const meta = fresh ? STATUS[live.status!] : { label: "Sem leitura", tone: "muted" as const };
    const since = fresh && live.status_since ? `desde ${formatTime(live.status_since)}` : undefined;
    const detail = fresh && live.detail_text && live.detail_text !== live.status_text ? live.detail_text : null;

    return line.stations.map((station, order) => ({
      id: `${line.id}-${station.name}`,
      line: lineIndex,
      order,
      title: station.name,
      label: meta.label,
      date: since,
      description: [
        station.note,
        `Situação da Linha ${line.id}-${line.name}: ${meta.label.toLowerCase()}${since ? ` ${since}` : ""}.`,
        detail && !/^(situação|operação) normal$/i.test(detail) ? detail : null,
      ]
        .filter(Boolean)
        .join(" "),
      image: stationSign(line.id, line.name, station.name, meta.label, meta.tone),
    }));
  });
}
