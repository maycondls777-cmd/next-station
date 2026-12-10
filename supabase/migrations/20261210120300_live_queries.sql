-- =============================================================================
-- Consultas da vertente Live e o contrato com a vertente Route.
--
--   line_status_current      situação atual de cada linha (front e motor de rotas)
--   line_status_at(t)        situação de cada linha num instante passado
--   line_incident_timeline   ocorrências com nome, cor e duração
--   line_availability(a, b)  tempo em operação normal por linha
--   line_status_heatmap(...) mapa de calor dia da semana × hora
--
-- Fuso para agregações por dia/hora: America/Sao_Paulo.
-- =============================================================================

-- Situação atual. É o que o motor de rotas lê: route_usable e
-- route_time_factor já vêm resolvidos.
create view line_status_current
with (security_invoker = true) as
with current as (
  select
    l.*,
    p.id                as period_id,
    p.status,
    p.status_text,
    p.detail_title,
    p.detail_text,
    p.started_at        as status_since,
    p.last_seen_at,
    p.source_updated_at,
    (p.id is null or p.last_seen_at < now() - interval '10 minutes') as is_stale
  from lines l
  left join line_status_periods p on p.line_id = l.id and p.ended_at is null
  where l.is_active
)
select
  c.id                 as line_id,
  c.name               as line_name,
  c.color_hex,
  c.operator_id,
  c.mode,
  c.status,
  sc.label             as status_label,
  sc.severity,
  coalesce(sc.is_disruption, false) as is_disruption,
  c.status_text,
  c.detail_title,
  c.detail_text,
  c.status_since,
  c.last_seen_at,
  c.source_updated_at,
  -- Sem leitura há mais de 10 min (ou nunca lida): não dá para confiar.
  c.is_stale,
  i.id                 as incident_id,
  i.started_at         as incident_started_at,
  i.worst_status       as incident_worst_status,
  -- Para o motor de rotas. Leitura velha = sem informação: assume a linha
  -- utilizável e sem penalidade, e o front avisa que o dado está velho.
  case when c.is_stale then true else sc.route_usable end           as route_usable,
  case when c.is_stale then 1.00 else sc.route_time_factor end      as route_time_factor
from current c
left join status_catalog sc on sc.status = c.status
left join line_incidents i on i.line_id = c.id and i.ended_at is null;

comment on view line_status_current is
  'Situação atual por linha ativa. route_usable/route_time_factor são o contrato com o motor de rotas.';

-- Situação de cada linha em um instante passado. Serve ao Route para
-- reproduzir uma ocorrência ("e se eu tivesse saído ontem às 18h?") e aos
-- testes do Desvio. Linha sem período cobrindo o instante = não observada.
create function line_status_at(p_at timestamptz)
returns table (
  line_id smallint,
  status line_status,
  status_text text,
  detail_text text,
  status_since timestamptz,
  route_usable boolean,
  route_time_factor numeric
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select p.line_id, p.status, p.status_text, p.detail_text, p.started_at,
         sc.route_usable, sc.route_time_factor
  from line_status_periods p
  join status_catalog sc on sc.status = p.status
  where p.started_at <= p_at
    and (
      p_at < p.ended_at
      or (p.ended_at is null and p_at <= p.last_seen_at)
      -- período fechado por buraco/sumiço termina na última leitura, inclusive
      or (p.end_reason in ('gap', 'line_missing') and p_at = p.ended_at)
    )
  order by p.line_id;
$$;

-- Linha do tempo das falhas.
create view line_incident_timeline
with (security_invoker = true) as
select
  i.id                as incident_id,
  i.line_id,
  l.name              as line_name,
  l.color_hex,
  i.started_at,
  i.ended_at,
  i.ended_at is null  as is_ongoing,
  extract(epoch from coalesce(i.ended_at, now()) - i.started_at)::integer as duration_seconds,
  -- Duração mínima garantida (até a última leitura que ainda viu a falha).
  extract(epoch from i.last_seen_at - i.started_at)::integer               as confirmed_seconds,
  i.worst_status,
  sc.label            as worst_status_label,
  i.worst_severity,
  i.first_status_text,
  i.first_detail_text,
  i.last_detail_text,
  i.periods
from line_incidents i
join lines l on l.id = i.line_id
join status_catalog sc on sc.status = i.worst_status;

-- Tempo em operação normal por linha no intervalo [p_from, p_to).
--   observed_seconds   tempo com leitura (buracos de coleta ficam de fora)
--   service_seconds    observado, menos "operação encerrada"
--   normal_ratio       normal / service  → "quanto tempo ficou em operação normal"
--   undisrupted_ratio  (service - falhas) / service → conta 'special' como ok
create function line_availability(p_from timestamptz, p_to timestamptz)
returns table (
  line_id smallint,
  line_name text,
  observed_seconds integer,
  service_seconds integer,
  normal_seconds integer,
  disrupted_seconds integer,
  normal_ratio numeric,
  undisrupted_ratio numeric,
  incidents integer,
  avg_incident_seconds integer
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with clipped as (
    select p.line_id, p.status,
           extract(epoch from least(coalesce(p.ended_at, p.last_seen_at), p_to)
                              - greatest(p.started_at, p_from)) as secs
    from line_status_periods p
    where p.started_at < p_to
      and coalesce(p.ended_at, p.last_seen_at) > p_from
  ),
  agg as (
    select c.line_id,
           sum(c.secs)                                       as observed,
           coalesce(sum(c.secs) filter (where sc.is_service_hours), 0) as service,
           coalesce(sum(c.secs) filter (where c.status = 'normal'), 0) as normal,
           coalesce(sum(c.secs) filter (where sc.is_disruption), 0)    as disrupted
    from clipped c
    join status_catalog sc on sc.status = c.status
    group by c.line_id
  ),
  inc as (
    select i.line_id,
           count(*) as n,
           avg(extract(epoch from i.ended_at - i.started_at)) filter (where i.ended_at is not null) as avg_secs
    from line_incidents i
    where i.started_at >= p_from and i.started_at < p_to
    group by i.line_id
  )
  select l.id,
         l.name,
         coalesce(a.observed, 0)::integer,
         coalesce(a.service, 0)::integer,
         coalesce(a.normal, 0)::integer,
         coalesce(a.disrupted, 0)::integer,
         case when a.service > 0 then round(a.normal / a.service, 4) end,
         case when a.service > 0 then round((a.service - a.disrupted) / a.service, 4) end,
         coalesce(i.n, 0)::integer,
         round(i.avg_secs)::integer
  from lines l
  left join agg a on a.line_id = l.id
  left join inc i on i.line_id = l.id
  where l.is_active or a.line_id is not null
  order by l.id;
$$;

-- Mapa de calor: segundos por (linha, dia da semana, hora) no horário de
-- São Paulo. day_of_week: 0 = domingo ... 6 = sábado. Janela limitada a 400
-- dias para a função continuar barata quando chamada pela API pública.
create function line_status_heatmap(
  p_from timestamptz,
  p_to timestamptz,
  p_line_id smallint default null
)
returns table (
  line_id smallint,
  day_of_week smallint,
  hour smallint,
  observed_seconds integer,
  service_seconds integer,
  normal_seconds integer,
  disrupted_seconds integer
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with bounds as (
    select greatest(p_from, p_to - interval '400 days') as f, p_to as t
  ),
  buckets as (
    select b                                                   as local_start,
           b at time zone 'America/Sao_Paulo'                  as start_utc,
           (b + interval '1 hour') at time zone 'America/Sao_Paulo' as end_utc
    from bounds,
         generate_series(
           date_trunc('hour', bounds.f at time zone 'America/Sao_Paulo'),
           bounds.t at time zone 'America/Sao_Paulo',
           interval '1 hour'
         ) as b
  ),
  pieces as (
    select p.line_id, p.status, b.local_start,
           extract(epoch from least(coalesce(p.ended_at, p.last_seen_at), b.end_utc, bounds.t)
                              - greatest(p.started_at, b.start_utc, bounds.f)) as secs
    from bounds
    join buckets b on true
    join line_status_periods p
      on p.started_at < least(b.end_utc, bounds.t)
     and coalesce(p.ended_at, p.last_seen_at) > greatest(b.start_utc, bounds.f)
    where p_line_id is null or p.line_id = p_line_id
  )
  select pc.line_id,
         extract(dow from pc.local_start)::smallint,
         extract(hour from pc.local_start)::smallint,
         sum(pc.secs)::integer,
         coalesce(sum(pc.secs) filter (where sc.is_service_hours), 0)::integer,
         coalesce(sum(pc.secs) filter (where pc.status = 'normal'), 0)::integer,
         coalesce(sum(pc.secs) filter (where sc.is_disruption), 0)::integer
  from pieces pc
  join status_catalog sc on sc.status = pc.status
  where pc.secs > 0
  group by 1, 2, 3
  order by 1, 2, 3;
$$;
