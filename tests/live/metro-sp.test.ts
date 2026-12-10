import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  decodeEntities,
  parseBrazilianDateTime,
  parseMetroSp,
  SourceFormatError,
} from "../../supabase/functions/_shared/live/sources/metro-sp.ts";

const fixture = (name: string) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8");
const observedAt = new Date("2026-12-10T13:22:00Z");

describe("parseMetroSp: página real (10/12/2026)", () => {
  const snapshot = parseMetroSp(fixture("direto-metro-2026-12-10-normal.html"), observedAt);

  it("lê as 7 linhas na ordem da página", () => {
    expect(snapshot.lines.map((l) => l.lineId)).toEqual([1, 2, 3, 4, 5, 15, 17]);
  });

  it("lê nome, cor e situação", () => {
    expect(snapshot.lines[0]).toMatchObject({
      lineId: 1,
      name: "Azul",
      colorHex: "#171796",
      statusText: "Operação Normal",
      status: "normal",
      detailTitle: "Metrô",
      detailText: "Situação Normal",
      indicatorHex: "#00e000",
      sourceUpdatedAt: "2026-12-10T10:21:03-03:00",
    });
  });

  it("aceita horário sem segundos (ViaQuatro)", () => {
    const line4 = snapshot.lines.find((l) => l.lineId === 4)!;
    expect(line4.detailTitle).toBe("ViaQuatro");
    expect(line4.sourceUpdatedAt).toBe("2026-12-10T10:21:00-03:00");
  });

  it("linha 17 em operação transitória vira special, com o texto preservado", () => {
    const line17 = snapshot.lines.find((l) => l.lineId === 17)!;
    expect(line17.status).toBe("special");
    expect(line17.statusText).toBe("Operação Transitória");
    expect(line17.detailText).toBe("Operação transitória das 6h às 22h de segunda a sábado.");
  });

  it("lê o rodapé e carimba a leitura", () => {
    expect(snapshot.sourceUpdatedAt).toBe("2026-12-10T10:21:26-03:00");
    expect(snapshot.observedAt).toBe("2026-12-10T13:22:00.000Z");
    expect(snapshot.source).toBe("metro-sp:direto-metro");
  });
});

describe("parseMetroSp: falhas (fixture sintética)", () => {
  const snapshot = parseMetroSp(fixture("direto-metro-synthetic-disrupted.html"), observedAt);

  it("velocidade reduzida, com entidade HTML no detalhe", () => {
    const line3 = snapshot.lines.find((l) => l.lineId === 3)!;
    expect(line3.status).toBe("reduced_speed");
    expect(line3.detailText).toBe("Velocidade reduzida entre Sé e Brás & maiores intervalos");
    expect(line3.indicatorHex).toBe("#ffff00");
    expect(line3.sourceUpdatedAt).toBe("2026-12-10T10:15:00-03:00");
  });

  it("paralisada", () => {
    const line4 = snapshot.lines.find((l) => l.lineId === 4)!;
    expect(line4.status).toBe("paralyzed");
    expect(line4.detailText).toBe("Circulação interrompida entre Luz e República");
  });

  it("as outras continuam normais", () => {
    expect(snapshot.lines.filter((l) => l.status === "normal").map((l) => l.lineId)).toEqual([1, 2, 5, 15]);
  });
});

describe("parseMetroSp: estrutura inesperada", () => {
  it("falha se não houver linhas", () => {
    expect(() => parseMetroSp("<html><body>manutenção</body></html>")).toThrow(SourceFormatError);
  });

  it("falha se o número da linha sumir", () => {
    const html = `<li class="linha"><div class="linha-numero"></div><div class="linha-situacao">Operação Normal</div></li>`;
    expect(() => parseMetroSp(html)).toThrow(/número da linha/);
  });

  it("falha se a situação sumir", () => {
    const html = `<li class="linha"><div class="linha-numero">1</div><div class="linha-situacao"></div></li>`;
    expect(() => parseMetroSp(html)).toThrow(/situação ausente/);
  });

  it("falha com linha repetida", () => {
    const li = `<li class="linha"><div class="linha-numero">1</div><div class="linha-situacao">Operação Normal</div></li>`;
    expect(() => parseMetroSp(li + li)).toThrow(/mais de uma vez/);
  });

  it("não confunde linha-situacao com linha-situacao-icon", () => {
    const html = `<li class="linha"><div class="linha-numero">2</div>
      <div class="linha-situacao-icon" style="background-color: #00E000"></div>
      <div class="linha-situacao">Paralisada</div></li>`;
    const [line] = parseMetroSp(html).lines;
    expect(line.statusText).toBe("Paralisada");
    expect(line.indicatorHex).toBe("#00e000");
  });
});

describe("helpers", () => {
  it("parseBrazilianDateTime", () => {
    expect(parseBrazilianDateTime("(atualizado em 01/02/2026 07:08:09)")).toBe("2026-02-01T07:08:09-03:00");
    expect(parseBrazilianDateTime("31/02/2026 07:08")).toBeNull();
    expect(parseBrazilianDateTime("ontem")).toBeNull();
    expect(parseBrazilianDateTime(null)).toBeNull();
  });

  it("decodeEntities", () => {
    expect(decodeEntities("S&eacute;? &amp; &#233; &#xE9; &quot;x&quot;")).toBe('S&eacute;? & é é "x"');
  });
});
