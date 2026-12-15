import { describe, expect, it } from "vitest";
import { buildIncidentFeed, countByLine, dayKey, dayLabel, sourceForLine, type FeedPeriod } from "../../web/lib/incident-feed";
import { buildIncidentRss, escapeXml } from "../../web/lib/incident-rss";
import type { Incident } from "../../web/lib/types";

const inc = (o: Partial<Incident> & Pick<Incident, "incident_id" | "line_id" | "started_at">): Incident => ({
  ended_at: null,
  is_ongoing: !o.ended_at,
  duration_seconds: 600,
  confirmed_seconds: 600,
  worst_status: "reduced_speed",
  worst_status_label: "Velocidade reduzida",
  first_status_text: "Velocidade Reduzida",
  first_detail_text: null,
  last_detail_text: null,
  ...o,
});
const per = (line_id: number, started_at: string, status: FeedPeriod["status"], status_text: string, detail_text: string | null = null): FeedPeriod => ({
  line_id,
  started_at,
  status,
  status_text,
  detail_text,
});

const NOW = "2026-12-15T15:00:00Z"; // 12:00 em SP

describe("buildIncidentFeed", () => {
  const incidents = [
    inc({ incident_id: 1, line_id: 9, started_at: "2026-12-15T14:34:01Z", ended_at: "2026-12-15T14:46:01Z" }),
    inc({ incident_id: 2, line_id: 8, started_at: "2026-12-15T00:08:00Z", ended_at: "2026-12-15T03:02:00Z", worst_status: "partial" }),
    inc({ incident_id: 3, line_id: 1, started_at: "2026-12-15T14:50:00Z", first_detail_text: "Velocidade reduzida entre Sé e Luz" }),
  ];
  const periods = [
    per(9, "2026-12-15T10:20:00Z", "normal", "Operação Normal"),
    per(9, "2026-12-15T14:34:01Z", "reduced_speed", "Maiores Intervalos", "Cliente na via."),
    per(9, "2026-12-15T14:40:00Z", "reduced_speed", "Maiores Intervalos", " Cliente  na via. "),
    per(9, "2026-12-15T14:42:00Z", "reduced_speed", "Maiores Intervalos", "Trens voltando ao normal."),
    per(9, "2026-12-15T14:46:01Z", "normal", "Operação Normal"),
    per(8, "2026-12-15T00:08:00Z", "partial", "Operação Parcial", "Manutenção"),
    per(8, "2026-12-15T03:02:00Z", "closed", "Operação Encerrada"),
    per(4, "2026-12-15T14:35:00Z", "partial", "Outra linha"),
  ];
  const days = buildIncidentFeed(incidents, periods, NOW);

  it("agrupa por dia de São Paulo, mais recente primeiro", () => {
    // 00:08Z do dia 15 é 21:08 do dia 14 em SP.
    expect(days.map((d) => d.key)).toEqual(["2026-12-15", "2026-12-14"]);
    expect(days[0].label).toBe("Hoje");
    expect(days[1].label).toBe("Ontem");
    expect(days[0].incidents.map((i) => i.incident.incident_id)).toEqual([3, 1]);
  });

  it("lista as atualizações da linha certa, sem repetir texto", () => {
    const l9 = days[0].incidents[1];
    expect(l9.updates.map((u) => u.text)).toEqual(["Cliente na via.", "Trens voltando ao normal."]);
    expect(l9.source).toBe("Motiva");
  });

  it("descreve o fim: normalizada ou encerrada pelo horário", () => {
    expect(days[0].incidents[1].end?.kind).toBe("normalized");
    expect(days[1].incidents[0].end?.kind).toBe("closed");
    expect(days[1].incidents[0].end?.text).toMatch(/horário de funcionamento/);
  });

  it("sem períodos, usa o primeiro texto da ocorrência; em andamento não tem fim", () => {
    const l1 = days[0].incidents[0];
    expect(l1.end).toBeNull();
    expect(l1.updates).toEqual([{ at: "2026-12-15T14:50:00Z", status: "reduced_speed", text: "Velocidade reduzida entre Sé e Luz" }]);
    expect(l1.source).toBe("Direto do Metrô");
  });

  it("fim sem período correspondente vira encerramento genérico", () => {
    const [d] = buildIncidentFeed([inc({ incident_id: 9, line_id: 2, started_at: NOW, ended_at: "2026-12-15T15:10:00Z" })], [], NOW);
    expect(d.incidents[0].end).toEqual({ at: "2026-12-15T15:10:00Z", kind: "other", text: "Ocorrência encerrada." });
  });

  it("ignora datas inválidas e lista vazia", () => {
    expect(buildIncidentFeed([], [], NOW)).toEqual([]);
    expect(buildIncidentFeed([inc({ incident_id: 1, line_id: 1, started_at: "lixo" })], [per(1, "lixo", "normal", "x")], NOW)).toEqual([]);
  });
});

describe("auxiliares", () => {
  it("dayKey usa o fuso de São Paulo", () => {
    expect(dayKey("2026-12-15T02:59:00Z")).toBe("2026-12-14");
    expect(dayKey("2026-12-15T03:00:00Z")).toBe("2026-12-15");
  });
  it("dayLabel nomeia dias antigos por extenso", () => {
    expect(dayLabel("2026-12-12", NOW)).toBe("Sábado, 12 de dezembro");
  });
  it("countByLine e sourceForLine", () => {
    expect(countByLine([{ line_id: 1 }, { line_id: 1 }, { line_id: 9 }])).toEqual({ 1: 2, 9: 1 });
    expect(sourceForLine(8)).toBe("Motiva");
    expect(sourceForLine(15)).toBe("Direto do Metrô");
    expect(sourceForLine(7)).toBe("TIC Trens");
    expect(sourceForLine(10)).toBe("TIC Trens");
  });
});

describe("RSS", () => {
  it("escapa XML e remove caracteres de controle", () => {
    expect(escapeXml(`<a href="x">&'\u0001</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;");
  });
  it("gera um item por ocorrência com título, link e desfecho", () => {
    const days = buildIncidentFeed(
      [inc({ incident_id: 7, line_id: 3, started_at: "2026-12-15T14:00:00Z", ended_at: "2026-12-15T14:10:00Z", first_detail_text: "Falha <sinal> & atraso" })],
      [per(3, "2026-12-15T14:10:00Z", "normal", "Operação Normal")],
      NOW,
    );
    const xml = buildIncidentRss({ days, siteUrl: "https://www.nextsampa.online", lineNames: { 3: "Vermelha" }, builtAt: NOW });
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("<title>Velocidade reduzida · Linha 3 – Vermelha</title>");
    expect(xml).toContain("<link>https://www.nextsampa.online/linha/3</link>");
    expect(xml).toContain("nextsampa-ocorrencia-7-fim");
    expect(xml).toContain("Falha &lt;sinal&gt; &amp; atraso");
    expect(xml).toContain("Situação normalizada");
    expect(xml.match(/<item>/g)).toHaveLength(1);
  });
});
