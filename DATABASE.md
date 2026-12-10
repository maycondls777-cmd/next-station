# Banco de dados

Postgres (Supabase), schema `public`. Migrations em `supabase/migrations/`.

## Tabelas

### Rede (base das duas vertentes)

| Tabela | O que guarda |
| --- | --- |
| `operators` | Metrô, ViaQuatro, ViaMobilidade |
| `lines` | Uma linha por linha da rede. **`id` = número oficial** (1, 2, 3, 4, 5, 8, 9, 15, 17) |

`lines.id` é a chave que tudo referencia: períodos e ocorrências hoje,
estações e conexões amanhã. Linha que aparece na fonte sem cadastro (ex.:
inauguração da Linha 6) é criada pelo coletor com `auto_discovered = true`,
para completar `operator_id` e `mode` à mão.

### Live

| Tabela | O que guarda |
| --- | --- |
| `status_catalog` | O que cada situação significa: gravidade, se é falha, se é horário de serviço, peso para rotas |
| `collector_runs` | Uma linha por leitura da fonte, com sucesso ou falha |
| `line_status_periods` | Histórico comprimido: um período por estado contínuo de cada linha |
| `line_incidents` | Ocorrências: trechos contínuos com falha numa linha |

**Situações** (`line_status`):

| status | texto na fonte | falha? | rota |
| --- | --- | --- | --- |
| `normal` | Operação Normal | não | fator 1,0 |
| `special` | Operação Diferenciada / Transitória, Atividade Programada | não | fator 1,2 |
| `unavailable` | Dados Indisponíveis | não | fator 1,0 |
| `unknown` | texto não reconhecido (original preservado) | não | fator 1,0 |
| `reduced_speed` | Velocidade Reduzida, maiores intervalos | **sim** | fator 1,5 |
| `partial` | Operação Parcial | **sim** | fator 2,0 |
| `paralyzed` | Paralisada | **sim** | inutilizável |
| `closed` | Operação Encerrada | não (fora do horário) | inutilizável |

Os pesos ficam em `status_catalog` e podem ser ajustados sem deploy.

### Regras do histórico (`ingest_snapshot`)

- **Mesmo estado** (situação, texto, título e detalhe iguais): só avança
  `last_seen_at`. O "atualizado em" da fonte fica de fora da comparação porque,
  nas linhas do Metrô, ele muda a cada minuto.
- **Estado novo**: fecha o período aberto (`end_reason = 'changed'`) e abre
  outro. A fronteira é o "atualizado em" da fonte quando ele cai entre a leitura
  anterior e a atual; senão, o momento da leitura. Erro máximo: o intervalo do
  cron (2 min).
- **Buraco de coleta** (mais de 10 min sem leitura): o período é fechado na
  última leitura (`end_reason = 'gap'`) e outro abre quando a coleta volta. O
  intervalo sem leitura não pertence a nenhum período.
- **Linha some da fonte**: numa leitura completa (sem `error`), fecha na
  última leitura (`'line_missing'`). Numa leitura parcial a linha segue
  aberta: só não foi lida nesta rodada (ver Limitações).
- **Leitura fora de ordem ou repetida**: registrada como falha, ignorada.
- **Ocorrência**: abre no primeiro período com `is_disruption`, acumula
  períodos seguidos com falha (guardando a pior situação) e fecha no primeiro
  período sem falha. `last_seen_at` é a última leitura que ainda viu a falha:
  se houve buraco antes do fim, a duração real fica entre
  `last_seen_at - started_at` e `ended_at - started_at`.

Intervalo de um período: `[started_at, coalesce(ended_at, last_seen_at)]`.
Períodos fechados por `'changed'` são contíguos ao seguinte.

## Consultas

| Objeto | Uso |
| --- | --- |
| `line_status_current` (view) | Situação atual por linha. Front Live e motor de rotas |
| `line_status_at(t)` | Situação de cada linha no instante `t` (simular o passado no Route) |
| `line_incident_timeline` (view) | Linha do tempo das falhas, com nome, cor e duração |
| `line_availability(de, até)` | Tempo em operação normal por linha |
| `line_status_heatmap(de, até, linha?)` | Segundos por dia da semana × hora (fuso de São Paulo) |

Exemplos:

```sql
-- Situação agora
select line_id, line_name, status_label, detail_text, status_since, is_stale
from line_status_current;

-- Últimos 30 dias: % do tempo em operação normal
select line_name, normal_ratio, undisrupted_ratio, incidents, avg_incident_seconds
from line_availability(now() - interval '30 days', now());

-- Falhas da Linha 3 no último mês
select started_at, duration_seconds, worst_status_label, first_detail_text
from line_incident_timeline
where line_id = 3 and started_at > now() - interval '30 days'
order by started_at desc;

-- Mapa de calor da Linha 3: fração do tempo com falha por dia/hora
select day_of_week, hour, round(disrupted_seconds::numeric / nullif(service_seconds, 0), 3) as falha
from line_status_heatmap(now() - interval '90 days', now(), 3::smallint);
```

`line_availability` devolve duas taxas:

- `normal_ratio` = tempo em `normal` ÷ tempo observado em horário de serviço.
  É o "quanto tempo ficou em operação normal". A Linha 17, em operação
  transitória permanente, fica perto de 0 aqui.
- `undisrupted_ratio` = tempo sem falha ÷ o mesmo denominador. Conta `special`
  como ok.

## Contrato com a vertente Route

O motor de rotas lê **`line_status_current`** e usa duas colunas, já resolvidas:

| Coluna | Significado |
| --- | --- |
| `route_usable` | `false` = remover as arestas desta linha do grafo (gatilho do **Desvio**) |
| `route_time_factor` | multiplicar o tempo das arestas desta linha |

Leitura com mais de 10 minutos (`is_stale = true`) é tratada como "sem
informação": `route_usable = true`, fator 1,0. O front deve avisar.

Para reproduzir um cenário passado (testes do Desvio, "e se eu tivesse saído
ontem às 18h?"), `line_status_at(t)` devolve as mesmas duas colunas.

### Rede: estações e traçados

Migration `20261210120800_stations.sql`:

| Tabela | Conteúdo |
| --- | --- |
| `stations` | `id` (slug do nome: `se`, `palmeiras-barra-funda`), `name`, `lat`, `lon`, `osm_ref` ou `wikidata_id` (origem) |
| `line_stations` | `line_id`, `station_id`, `seq` (1..n de uma ponta à outra); PK `(line_id, seq)`, único `(line_id, station_id)` |

Baldeação = a mesma estação em mais de uma linha (`luz` nas linhas 1, 4, 7,
11). Leitura pública, escrita só por migration.

A carga atual veio do Wikidata (CC0, `npm run import:stations -- --source
wikidata`); o mesmo script lê o OpenStreetMap (ODbL, padrão). Ele gera uma
migration `*_stations_data.sql` idempotente: cria as linhas que faltam
(CPTM) sem mexer nas existentes, faz upsert das estações e troca o traçado
inteiro de cada linha importada. Para cada linha usa a relação do OSM com
mais paradas (o serviço parador); estações de mesmo nome em linhas
diferentes viram uma só, com aviso se os pontos estiverem a mais de 800 m.

No Wikidata, o traçado sai das "estações adjacentes" (P197) qualificadas
pela linha, só entre estações em uso (P5817); se não formar um caminho
simples, a linha é pulada com aviso. Nomes são limpos entre fontes
("Terminal Intermodal Pinheiros" → Pinheiros, "Estação da Luz" → Luz).
Limite conhecido da carga de 10/12/2026: a Linha 7 termina na Luz. No
Wikidata as pontas da linha são Jundiaí, Luz e Palmeiras-Barra Funda; o Brás
aparece ligado à linha, mas sem vizinhança nem data, e não houve fonte
oficial acessível para confirmar o trecho Luz–Brás. A 17-Ouro entrou com o
trecho em operação desde 31/03/2026 (Congonhas–Morumbi, 7 estações).

Linhas sem fonte de status (CPTM) entram em `lines` para o Route; o quadro
do front mostra só as linhas que já tiveram alguma leitura.

### `station_connections` (caminhadas entre estações)

Ligações a pé entre estações **diferentes** (baldeação na mesma estação não
precisa de linha aqui: vem de `line_stations`). Um par por linha, com
`from_station < to_station`; `walking_seconds` entre 30 e 1800;
`connection_type` em `pedestrian_tunnel`, `walkway` ou `street`;
`is_estimate` marca tempos não oficiais. Leitura pública, escrita só por
migration. Hoje: Consolação ↔ Paulista (túnel, 300 s, estimado).

Os tempos de viagem **não** estão no banco: o motor estima pela distância
entre as estações (ver `web/lib/routing.ts`). Quando houver tabela oficial,
ela entra como `connections` com `travel_seconds` por trecho.

Peso de uma aresta `ride` = tempo do trecho × `route_time_factor` da linha;
arestas de linha com `route_usable = false` saem do grafo. O Desvio é o
caminho mínimo recalculado sem elas.

**Operação parcial por trecho.** Hoje `partial` vale para a linha inteira. O
`detail_text` costuma dizer o trecho ("entre Sé e Brás"); com `stations`
cadastradas, um passo futuro é interpretar esse texto para bloquear só as
arestas daquele trecho.

## Acesso

- Leitura pública (`anon`, `authenticated`) em todas as tabelas, views e
  funções de consulta: são dados públicos.
- Escrita só por `ingest_snapshot`, executável apenas pela `service_role`.
- Views com `security_invoker`, RLS ligado em todas as tabelas.

## Limitações conhecidas

- As fontes são lidas juntas e gravadas como uma leitura só (`source` =
  `metro-sp:direto-metro+motiva:ccrvm8e9`). Se uma delas falhar, a rodada é
  `ok` com `error` preenchido, e as linhas dela seguem abertas com a última
  situação lida; se a fonte ficar fora mais de 10 min, a regra do buraco
  fecha o período na volta e `line_status_current` já as marca `is_stale`.
  Uma fonte com horário próprio de rodada exigiria levar `source` às regras
  de "linha sumiu" e "leitura fora de ordem".
- Precisão das fronteiras: até 2 minutos (intervalo do cron), exceto quando a
  fonte informa o horário da mudança.
- Rodadas `ok` com mais de 90 dias e sem período associado são apagadas por um
  job diário. Falhas ficam para sempre.
