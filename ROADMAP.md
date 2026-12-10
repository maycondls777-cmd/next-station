# Roadmap

## Fase 1: coletor Live (feito)

- [x] Leitura do "Direto do Metrô" (linhas 1, 2, 3, 4, 5, 15, 17)
- [x] Situação canônica com texto original preservado
- [x] Histórico em períodos, ocorrências, buracos de coleta explícitos
- [x] Consultas: situação atual, situação num instante, linha do tempo, disponibilidade, mapa de calor
- [x] Edge Function + pg_cron a cada 2 min
- [x] Testes: parser (fixture real), coletor, cenário SQL completo; CI

## Fase 2: front Live (feito)

- [x] App Next.js: quadro de situação atual (lê `line_status_current`)
- [x] Página da linha: disponibilidade, linha do tempo das falhas, mapa de calor
- [x] Indicador de saúde do coletor (última rodada ok, falhas recentes)
- [x] Aviso na tela quando o coletor fica mais de 10 min sem rodada ok
- [x] Mapa interativo das linhas 1 a 5 com a situação atual em cada estação
- [ ] Publicar o front (Vercel)

## Fase 3: rede (base do Route)

- [x] `stations` e `line_stations`, com importador do OpenStreetMap (`npm run import:stations`)
- [x] Carga: 180 estações, 14 linhas, incluindo a 17-Ouro (Wikidata, 10/12/2026; o OpenStreetMap não respondeu do ambiente de desenvolvimento)
- [ ] Confirmar com fonte oficial se a Linha 7 vai até o Brás (hoje termina na Luz)
- [ ] `connections` e tempos entre estações
- [ ] Baldeações e caminhadas entre estações

## Fase 4: Route + Desvio

- [ ] Motor de caminho mínimo (`_shared/route`) com pesos de `status_catalog`
- [ ] Desvio: recalcular sem as linhas `route_usable = false`
- [ ] Operação parcial por trecho, interpretando o `detail_text`
- [ ] Simulação do passado com `line_status_at(t)`

## Depois

- [x] ViaMobilidade 8 e 9 (API da Motiva) como segunda fonte
- [ ] CPTM (7, 10, 11, 12, 13) como nova fonte. Verificado em 10/12/2026: o
      quadro do site da CPTM lê `/cms-subway-lines-api/api/v1/lines/status`,
      que responde 403 ("Acesso negado: Não autorizado") a clientes fora do
      navegador, atrás de proteção anti-robô. Não contornamos: falta uma fonte
      aberta (pedido à CPTM ou dados abertos do Estado).
