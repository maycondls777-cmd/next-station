-- =============================================================================
-- Live: situação das linhas, histórico e ocorrências.
--
-- Modelo:
--   collector_runs       uma linha por leitura da fonte (com sucesso ou não)
--   line_status_periods  histórico comprimido: um período por estado contínuo
--                        de cada linha. O período aberto (ended_at null) é a
--                        situação atual.
--   line_incidents       ocorrências: sequência contínua de períodos com
--                        is_disruption = true (a linha do tempo das falhas)
--   status_catalog       o que cada situação significa para o histórico e
--                        para o motor de rotas (ajustável sem deploy)
--
-- Princípio: tempo sem observação NÃO conta como operação normal. Se o
-- coletor ficar mais de 10 minutos sem ler a fonte, o período é fechado na
-- última leitura e um novo começa quando a coleta volta. O buraco fica
-- visível no histórico.
-- =============================================================================

create type line_status as enum (
  'normal',        -- Operação Normal
  'reduced_speed', -- Velocidade Reduzida / maiores intervalos
  'partial',       -- Operação Parcial (trecho sem circulação)
  'paralyzed',     -- Paralisada
  'special',       -- Operação Diferenciada / Transitória / Atividade Programada
  'closed',        -- Operação Encerrada (fora do horário)
  'unavailable',   -- Dados Indisponíveis (a própria fonte não sabe)
  'unknown'        -- texto que o coletor não reconheceu (o texto original fica salvo)
);

-- -----------------------------------------------------------------------------
-- Catálogo de situações
-- -----------------------------------------------------------------------------
create table status_catalog (
  status            line_status primary key,
  label             text not null,
  -- 0 = sem impacto ... 4 = linha parada. Ordena "pior situação" de uma ocorrência.
  severity          smallint not null check (severity between 0 and 4),
  -- Conta como falha: abre/estende ocorrência e sai do "tempo em operação normal".
  is_disruption     boolean not null,
  -- false = fora do horário de operação; sai do denominador da disponibilidade.
  is_service_hours  boolean not null,
  -- Para o motor de rotas (vertente Route):
  route_usable      boolean not null,
  -- Multiplicador do tempo de viagem na linha. null quando route_usable = false.
  route_time_factor numeric(4, 2) check (route_time_factor > 0),
  check (route_usable = (route_time_factor is not null))
);

comment on table status_catalog is
  'Significado de cada situação. Ajuste pesos do motor de rotas aqui, sem deploy.';

insert into status_catalog
  (status,          label,                      severity, is_disruption, is_service_hours, route_usable, route_time_factor) values
  ('normal',        'Operação normal',          0,        false,         true,             true,         1.00),
  ('special',       'Operação especial',        1,        false,         true,             true,         1.20),
  ('unavailable',   'Dados indisponíveis',      1,        false,         true,             true,         1.00),
  ('unknown',       'Situação não reconhecida', 1,        false,         true,             true,         1.00),
  ('reduced_speed', 'Velocidade reduzida',      2,        true,          true,             true,         1.50),
  ('partial',       'Operação parcial',         3,        true,          true,             true,         2.00),
  ('paralyzed',     'Paralisada',               4,        true,          true,             false,        null),
  ('closed',        'Operação encerrada',       0,        false,         false,            false,        null);

-- -----------------------------------------------------------------------------
-- Rodadas do coletor
-- -----------------------------------------------------------------------------
create table collector_runs (
  id                bigint generated always as identity primary key,
  source            text not null,
  observed_at       timestamptz not null,
  ok                boolean not null,
  http_status       smallint,
  duration_ms       integer,
  lines_seen        smallint not null default 0,
  changes           smallint not null default 0,
  source_updated_at timestamptz,
  error             text,
  created_at        timestamptz not null default now()
);

comment on table collector_runs is
  'Uma linha por leitura da fonte. ok = false registra falhas (HTTP, formato, ordem).';

create index collector_runs_observed_idx on collector_runs (observed_at desc);
create index collector_runs_failures_idx on collector_runs (observed_at desc) where not ok;

-- -----------------------------------------------------------------------------
-- Histórico: períodos de estado
-- -----------------------------------------------------------------------------
create table line_status_periods (
  id                bigint generated always as identity primary key,
  line_id           smallint not null references lines (id),
  status            line_status not null,
  status_text       text not null,
  detail_title      text,
  detail_text       text,
  indicator_hex     text,
  -- Intervalo observado: [started_at, coalesce(ended_at, last_seen_at)].
  started_at        timestamptz not null,
  ended_at          timestamptz,
  last_seen_at      timestamptz not null,
  observations      integer not null default 1,
  -- "atualizado em" informado pela fonte na primeira leitura deste estado.
  source_updated_at timestamptz,
  opened_by_run     bigint references collector_runs (id),
  -- changed      = a fonte passou a informar outro estado
  -- gap          = o coletor ficou sem ler a fonte; fechado na última leitura
  -- line_missing = a linha sumiu da fonte; fechado na última leitura
  end_reason        text check (end_reason in ('changed', 'gap', 'line_missing')),
  check (last_seen_at >= started_at),
  check (ended_at is null or ended_at >= started_at),
  check ((ended_at is null) = (end_reason is null))
);

comment on table line_status_periods is
  'Histórico comprimido: um período por estado contínuo. ended_at null = situação atual.';

create unique index line_status_periods_one_open_idx
  on line_status_periods (line_id) where ended_at is null;
create index line_status_periods_line_time_idx
  on line_status_periods (line_id, started_at desc);
create index line_status_periods_time_idx
  on line_status_periods (started_at);

-- -----------------------------------------------------------------------------
-- Ocorrências (linha do tempo das falhas)
-- -----------------------------------------------------------------------------
create table line_incidents (
  id                bigint generated always as identity primary key,
  line_id           smallint not null references lines (id),
  started_at        timestamptz not null,
  -- Fim = primeira leitura sem falha. null = em andamento.
  ended_at          timestamptz,
  -- Última leitura que ainda viu a falha. Se houve buraco de coleta antes do
  -- fim, a duração real está entre (last_seen_at - started_at) e
  -- (ended_at - started_at).
  last_seen_at      timestamptz not null,
  worst_status      line_status not null,
  worst_severity    smallint not null,
  first_status_text text not null,
  first_detail_text text,
  last_detail_text  text,
  periods           integer not null default 1,
  check (last_seen_at >= started_at),
  check (ended_at is null or ended_at >= last_seen_at)
);

comment on table line_incidents is
  'Ocorrências: trechos contínuos com falha (is_disruption) em uma linha.';

create unique index line_incidents_one_open_idx
  on line_incidents (line_id) where ended_at is null;
create index line_incidents_line_time_idx
  on line_incidents (line_id, started_at desc);
create index line_incidents_time_idx
  on line_incidents (started_at desc);
