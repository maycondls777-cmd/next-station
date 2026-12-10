# Arquitetura

## Fluxo do coletor

```
pg_cron (*/2 * * * *)
  └─ pg_net POST /functions/v1/collect-live-status   (x-collector-secret)
       └─ Edge Function
            ├─ fontes, em paralelo (DEFAULT_SOURCES em collect.ts):
            │    ├─ metro-sp   "Direto do Metrô" (HTML) → 1, 2, 3, 4, 5, 15, 17
            │    └─ motiva     API pública da Motiva (JSON) → 8, 9
            ├─ parse*()            → linhas (falha alto se o formato mudar)
            ├─ normalizeStatus()   "Velocidade Reduzida" → reduced_speed
            ├─ junta as fontes     uma leitura só; linha repetida: vale a 1ª fonte
            └─ ingest_snapshot()   RPC no Postgres, uma transação:
                 ├─ collector_runs        registra a rodada (sempre)
                 ├─ line_status_periods   estende ou fecha/abre período
                 └─ line_incidents        abre, estende ou encerra ocorrência
```

### Decisões

- **A regra do histórico mora no banco** (`ingest_snapshot`), não no
  TypeScript. Qualquer coletor (Edge Function, script local, um backfill
  futuro) produz o mesmo histórico, e a regra é testada em SQL.
- **Histórico comprimido em períodos**, não uma linha por leitura. Uma linha
  parada por 40 minutos é um registro, não 20. Duração, linha do tempo e mapa
  de calor saem direto de `started_at`/`ended_at`.
- **Tempo sem observação não é tempo normal.** Toda rodada (inclusive falha)
  fica em `collector_runs`, e um buraco de mais de 10 minutos fecha os
  períodos na última leitura. Disponibilidade = tempo normal ÷ tempo
  *observado* em horário de serviço.
- **O texto original nunca é descartado.** A situação canônica (enum) é uma
  interpretação; `status_text`/`detail_text` guardam o que a fonte disse, e uma
  situação desconhecida vira `unknown` sem derrubar a rodada.
- **Parser estrito.** Se a página mudar de estrutura, a rodada vira
  `ok = false` com `SourceFormatError` em `collector_runs`, em vez de gravar
  lixo no histórico.
- **Núcleo em TypeScript puro** (`_shared/live`): só usa `fetch`, então roda
  em Deno (Edge Function), Node (`scripts/collect.ts`) e Vitest sem adaptação.
- **pg_cron + Edge Function** em vez de GitHub Actions ou Vercel Cron: roda a
  cada 2 minutos sem atraso de fila, perto da fonte (região São Paulo), e sem
  custo no plano gratuito. A página tem `cache-control: max-age=60`; 2 minutos
  é um ritmo educado.

## Pastas

```
supabase/
  config.toml
  migrations/                     schema: rede, live, ingestão, consultas, acesso, cron
  functions/
    _shared/live/                 núcleo do coletor (TS puro)
      types.ts                    LineStatus, LineReport, Snapshot
      normalize.ts                texto da fonte → situação canônica
      sources/metro-sp.ts         fonte "Direto do Metrô"
      collect.ts                  uma rodada → payload de ingest_snapshot
      store.ts                    grava via RPC (PostgREST, só fetch)
    collect-live-status/          Edge Function chamada pelo cron
scripts/
  collect.ts                      rodada pelo Node (--dry-run, --file)
  test-db.sh                      migrations + testes SQL num banco descartável
tests/
  fixtures/                       HTML real da fonte + variação sintética com falhas
  live/                           Vitest: parser, normalizador, coletor
  db/                             cenários SQL do histórico
```

### Vertente Route (no ar)

```
web/
  lib/routing.ts          grafo estação@linha + Dijkstra + alternativas (TS puro)
  lib/route-search.ts     validação e resposta de POST /api/v1/routes/search
  lib/route-data.ts       conexões a pé e condição das linhas (banco)
  app/api/v1/             API pública (ver docs/PLANO.md e /api/v1/openapi.json)
  components/planner/     planejador, rotas salvas (localStorage), seletor de estação
supabase/migrations/*_station_connections.sql   caminhadas entre estações
```

O motor roda na função da Vercel que atende `/api/v1/routes/search`; a rede
cabe em memória e o cálculo leva milissegundos. Lê `line_status_current`
(contrato em [DATABASE.md](DATABASE.md#contrato-com-a-vertente-route)). A
decisão de não separar um backend (NestJS/Redis) está em
[docs/PLANO.md](docs/PLANO.md#decisão-de-arquitetura).

### Novas fontes

Cada fonte é um módulo em `_shared/live/sources/` que devolve um `Snapshot`,
registrado em `DEFAULT_SOURCES` (`collect.ts`). Todas são lidas na mesma
rodada e viram **uma leitura só**: assim as regras do banco ("linha sumiu",
"leitura fora de ordem") continuam valendo sem conhecer fontes. Se uma fonte
cai, a rodada grava as outras e registra o erro; as linhas da fonte caída
ficam sem leitura até ela voltar.

Já ligadas: "Direto do Metrô" e a API da Motiva (8 e 9). Próxima candidata: a
CPTM (7, 10, 11, 12, 13), que não está na API da Motiva. `lines.id` já é o
número oficial, único em toda a rede metropolitana.
