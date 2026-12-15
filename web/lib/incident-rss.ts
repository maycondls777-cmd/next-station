// RSS 2.0 das ocorrências. Puro: recebe a linha do tempo pronta.

import { formatDuration } from "./format";
import type { FeedDay } from "./incident-feed";
import { STATUS } from "./status";

const timeFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const fmt = (iso: string) => timeFmt.format(new Date(iso));

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Caracteres de controle não são XML válido.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

export function buildIncidentRss(opts: {
  days: FeedDay[];
  siteUrl: string;
  lineNames: Record<number, string>;
  builtAt: string;
}): string {
  const { days, siteUrl, lineNames, builtAt } = opts;
  const items = days.flatMap((d) => d.incidents).slice(0, 50);
  const link = `${siteUrl}/ocorrencias`;

  const itemXml = items
    .map(({ incident, updates, end, source }) => {
      const line = lineNames[incident.line_id] ?? incident.line_name ?? "";
      const title = `${STATUS[incident.worst_status].label} · Linha ${incident.line_id}${line ? ` – ${line}` : ""}${
        incident.is_ongoing ? " (em andamento)" : ""
      }`;
      const lines = [
        incident.is_ongoing
          ? `Em andamento desde ${fmt(incident.started_at)}.`
          : `Resolvida. Início ${fmt(incident.started_at)}, fim ${fmt(end?.at ?? incident.ended_at ?? incident.started_at)}, duração ${formatDuration(incident.duration_seconds)}.`,
        ...updates.map((u) => `${fmt(u.at)} – ${u.text} (fonte: ${source})`),
        ...(end ? [`${fmt(end.at)} – ${end.text}`] : []),
      ];
      return [
        "    <item>",
        `      <title>${escapeXml(title)}</title>`,
        `      <link>${escapeXml(`${siteUrl}/linha/${incident.line_id}`)}</link>`,
        // O id muda quando a ocorrência termina, para leitores mostrarem o desfecho.
        `      <guid isPermaLink="false">nextsampa-ocorrencia-${incident.incident_id}${end ? "-fim" : ""}</guid>`,
        `      <pubDate>${new Date(end?.at ?? incident.started_at).toUTCString()}</pubDate>`,
        `      <description>${escapeXml(lines.join("\n"))}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>Ocorrências no Metrô de São Paulo · Nextsampa</title>",
    `    <link>${escapeXml(link)}</link>`,
    `    <atom:link href="${escapeXml(`${link}/feed.xml`)}" rel="self" type="application/rss+xml" />`,
    "    <description>Falhas informadas pelas operadoras (Direto do Metrô, Motiva e TIC Trens), registradas a cada 2 minutos.</description>",
    "    <language>pt-BR</language>",
    `    <lastBuildDate>${new Date(builtAt).toUTCString()}</lastBuildDate>`,
    "    <ttl>2</ttl>",
    itemXml,
    "  </channel>",
    "</rss>",
    "",
  ]
    .filter((l) => l !== "")
    .join("\n");
}
