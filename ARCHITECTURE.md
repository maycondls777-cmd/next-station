# Arquitetura

## Fluxo do coletor

```
pg_cron (*/2 * * * *)
  └─ pg_net POST /functions/v1/collect-live-status   (x-collector-secret)
       └─ Edge Function
            ├─ fetchMetroSp()      baixa o "Direto do Metrô"
            ├─ parseMetroSp()      HTML → linhas (falha alto se o formato mudar)
            ├─ normalizeStatus()   "Velocidade Reduzida" → reduced_speed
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

### Onde a vertente Route vai entrar

```
supabase/
  migrations/*_network_stations.sql   stations, line_stations, connections
  functions/
    _shared/route/                    grafo + caminho mínimo + Desvio (TS puro)
    route/                            Edge Function: origem/destino → trajeto
web/ (Next.js)                        telas Live (já no ar) e Route
```

O motor de rotas lê `line_status_current` (contrato em
[DATABASE.md](DATABASE.md#contrato-com-a-vertente-route)) e, para simular o
passado, `line_status_at(t)`.

### Novas fontes

Cada fonte é um módulo em `_shared/live/sources/` que devolve um `Snapshot`.
Candidatas: CPTM e ViaMobilidade 8/9 (trens), quando o produto passar a cobrir
a rede de trilhos inteira. `lines.id` já é o número oficial, único em toda a
rede metropolitana.
