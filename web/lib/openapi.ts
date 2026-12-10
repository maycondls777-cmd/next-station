// Especificação OpenAPI 3.1 da API pública /api/v1 da NextSampa.

const error = { $ref: "#/components/schemas/Error" };
const json = (schema: object) => ({ content: { "application/json": { schema } } });
const data = (schema: object) => json({ type: "object", properties: { data: schema, meta: { type: "object" } }, required: ["data"] });
const errors = {
  "400": { description: "Parâmetros inválidos", ...json(error) },
  "503": { description: "Fonte de dados indisponível", ...json(error) },
};
const lineId = { name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } };

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "NextSampa API",
    version: "1.0.0",
    description:
      "Situação das linhas de Metrô e CPTM de São Paulo lida das operadoras a cada 2 min, cadastro da rede e planejador de rotas. Tempos de trajeto são estimativas.",
  },
  servers: [{ url: "/api/v1" }],
  paths: {
    "/lines": { get: { summary: "Linhas com a situação atual", responses: { "200": { description: "OK", ...data({ type: "array", items: { $ref: "#/components/schemas/Line" } }) }, ...errors } } },
    "/lines/{id}": { get: { summary: "Linha com estações", parameters: [lineId], responses: { "200": { description: "OK", ...data({ $ref: "#/components/schemas/Line" }) }, "404": { description: "Não encontrada", ...json(error) }, ...errors } } },
    "/lines/{id}/stations": { get: { summary: "Estações da linha, em ordem", parameters: [lineId], responses: { "200": { description: "OK", ...data({ type: "array", items: { $ref: "#/components/schemas/Station" } }) }, "404": { description: "Não encontrada", ...json(error) }, ...errors } } },
    "/lines/{id}/status": { get: { summary: "Situação atual e períodos das últimas 24 h", parameters: [lineId], responses: { "200": { description: "OK", ...data({ type: "object" }) }, "404": { description: "Não encontrada", ...json(error) }, ...errors } } },
    "/stations": {
      get: {
        summary: "Estações (busca sem acento)",
        parameters: [
          { name: "q", in: "query", schema: { type: "string", maxLength: 60 } },
          { name: "line", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "OK", ...data({ type: "array", items: { $ref: "#/components/schemas/Station" } }) }, ...errors },
      },
    },
    "/stations/{id}": { get: { summary: "Estação, linhas e conexões a pé", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", pattern: "^[a-z0-9-]+$" } }], responses: { "200": { description: "OK", ...data({ type: "object" }) }, "404": { description: "Não encontrada", ...json(error) }, ...errors } } },
    "/events/active": { get: { summary: "Ocorrências em andamento", responses: { "200": { description: "OK", ...data({ type: "array", items: { type: "object" } }) }, ...errors } } },
    "/network/summary": { get: { summary: "Indicadores da rede", responses: { "200": { description: "OK", ...data({ type: "object" }) }, ...errors } } },
    "/passenger-reports/summary": { get: { summary: "Avaliações dos passageiros (30 min)", responses: { "200": { description: "OK", ...data({ type: "array", items: { type: "object" } }) }, ...errors } } },
    "/health": { get: { summary: "Saúde do coletor", responses: { "200": { description: "OK", ...data({ type: "object" }) }, ...errors } } },
    "/routes/search": {
      post: {
        summary: "Planejar rota (até 3 opções)",
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["origin", "destination"],
            properties: {
              origin: { type: "string", description: "Id da estação", example: "jabaquara" },
              destination: { type: "string", example: "paulista" },
              preference: { type: "string", enum: ["fastest", "fewer_transfers", "avoid_issues"], default: "fastest" },
            },
          }),
        },
        responses: { "200": { description: "OK (options vazia se não houver caminho)", ...data({ type: "object" }) }, "413": { description: "Corpo grande demais", ...json(error) }, ...errors },
      },
    },
  },
  components: {
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: { code: { type: "string" }, message: { type: "string" }, details: {} },
          },
        },
      },
      Station: {
        type: "object",
        properties: { id: { type: "string" }, name: { type: "string" }, lat: { type: "number" }, lon: { type: "number" }, lines: { type: "array", items: { type: "integer" } } },
      },
      Line: {
        type: "object",
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          color: { type: "string" },
          operator: { type: ["string", "null"] },
          mode: { type: ["string", "null"] },
          category: { type: "string", enum: ["operation"] },
          stationCount: { type: "integer" },
          status: { type: "object", description: "available=false quando não há fonte oficial de status" },
        },
      },
    },
  },
} as const;
