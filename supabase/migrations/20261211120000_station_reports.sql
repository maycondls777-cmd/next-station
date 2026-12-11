-- =============================================================================
-- Relatos de passageiros por estação: "o que está acontecendo nesta estação?".
--
-- Percepção de quem está lá, NÃO informação oficial. Cada relato marca um ou
-- mais itens:
--   0 tudo normal · 1 estação lotada · 2 escada rolante parada
--   3 elevador parado · 4 acesso ou entrada fechada · 5 bilheteria ou recarga com problema
-- "Tudo normal" não se combina com os outros.
--
-- Mesmas regras das avaliações de linha (line_ratings):
--   - escrita só pela função report_station (a tabela não tem política para anon);
--   - um relato por aparelho e estação a cada 10 minutos;
--   - no máximo 6 por IP e estação a cada 10 minutos;
--   - aparelho e IP só como hash, apagados depois de 1 dia.
-- Leitura só agregada, por station_reports_summary.
-- =============================================================================

create table station_reports (
  id          bigint generated always as identity primary key,
  station_id  text not null references stations (id),
  issues      smallint[] not null
              check (cardinality(issues) between 1 and 6
                     and issues <@ array[0, 1, 2, 3, 4, 5]::smallint[]
                     and (not (0 = any (issues)) or cardinality(issues) = 1)),
  client_hash text check (client_hash ~ '^[0-9a-f]{64}$'),
  ip_hash     text check (ip_hash ~ '^[0-9a-f]{64}$'),
  created_at  timestamptz not null default now()
);

comment on table station_reports is
  'Relatos de passageiros por estação (percepção, não informação oficial). Hashes apagados após 1 dia.';

create index station_reports_recent on station_reports (station_id, created_at desc);
create index station_reports_client on station_reports (client_hash, station_id, created_at desc)
  where client_hash is not null;
create index station_reports_ip on station_reports (ip_hash, station_id, created_at desc)
  where ip_hash is not null;

alter table station_reports enable row level security;
revoke all on table station_reports from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Resumo dos últimos N minutos (padrão 60, máx. 180) de uma estação: quantos
-- relatos e quantos marcaram cada item. Só contagens.
-- -----------------------------------------------------------------------------
create function station_reports_summary(p_station_id text, p_minutes integer default 60)
returns table (
  station_id text,
  total      bigint,
  normal     bigint,
  lotada     bigint,
  escada     bigint,
  elevador   bigint,
  acesso     bigint,
  bilheteria bigint,
  last_at    timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select r.station_id,
         count(*),
         count(*) filter (where 0 = any (r.issues)),
         count(*) filter (where 1 = any (r.issues)),
         count(*) filter (where 2 = any (r.issues)),
         count(*) filter (where 3 = any (r.issues)),
         count(*) filter (where 4 = any (r.issues)),
         count(*) filter (where 5 = any (r.issues)),
         max(r.created_at)
  from station_reports r
  where r.station_id = p_station_id
    and r.created_at > now() - make_interval(mins => least(greatest(coalesce(p_minutes, 60), 1), 180))
  group by r.station_id;
$$;

-- -----------------------------------------------------------------------------
-- Envio. Devolve {ok: true} ou {ok: false, reason, retry_after_s}.
-- -----------------------------------------------------------------------------
create function report_station(p_station_id text, p_issues smallint[], p_client text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_window constant interval := interval '10 minutes';
  v_issues smallint[];
  v_ip text;
  v_client_hash text;
  v_ip_hash text;
  v_last timestamptz;
  v_ip_count integer;
begin
  if p_client is null or p_client !~ '^[A-Za-z0-9-]{16,64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_client');
  end if;

  select array_agg(distinct i order by i) into v_issues from unnest(p_issues) as i;
  if v_issues is null
     or cardinality(v_issues) = 0
     or not (v_issues <@ array[0, 1, 2, 3, 4, 5]::smallint[])
     or (0 = any (v_issues) and cardinality(v_issues) > 1) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_answer');
  end if;
  if p_station_id is null or not exists (select 1 from stations where id = p_station_id) then
    return jsonb_build_object('ok', false, 'reason', 'unknown_station');
  end if;

  v_ip := btrim(split_part(coalesce(
            nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''),
          ',', 1));
  v_client_hash := encode(sha256(convert_to('client:' || p_client, 'UTF8')), 'hex');
  v_ip_hash := case when v_ip = '' then null
                    else encode(sha256(convert_to('ip:' || v_ip, 'UTF8')), 'hex') end;

  perform pg_advisory_xact_lock(hashtext('station_reports:' || v_client_hash || ':' || p_station_id));

  select max(created_at) into v_last
  from station_reports
  where client_hash = v_client_hash and station_id = p_station_id
    and created_at > now() - v_window;
  if v_last is not null then
    return jsonb_build_object('ok', false, 'reason', 'too_soon',
      'retry_after_s', ceil(extract(epoch from (v_last + v_window - now())))::integer);
  end if;

  if v_ip_hash is not null then
    select count(*) into v_ip_count
    from station_reports
    where ip_hash = v_ip_hash and station_id = p_station_id
      and created_at > now() - v_window;
    if v_ip_count >= 6 then
      return jsonb_build_object('ok', false, 'reason', 'too_many_from_network');
    end if;
  end if;

  insert into station_reports (station_id, issues, client_hash, ip_hash)
  values (p_station_id, v_issues, v_client_hash, v_ip_hash);

  return jsonb_build_object('ok', true);
end;
$$;

-- A limpeza de hashes passa a cobrir os relatos de estação também.
create or replace function forget_rating_voters()
returns integer
language sql
volatile
security definer
set search_path = public
as $$
  with a as (
    update line_ratings set client_hash = null, ip_hash = null
    where created_at < now() - interval '1 day'
      and (client_hash is not null or ip_hash is not null)
    returning 1
  ), b as (
    update station_reports set client_hash = null, ip_hash = null
    where created_at < now() - interval '1 day'
      and (client_hash is not null or ip_hash is not null)
    returning 1
  )
  select ((select count(*) from a) + (select count(*) from b))::integer;
$$;

revoke all on function station_reports_summary(text, integer) from public;
revoke all on function report_station(text, smallint[], text) from public;
revoke all on function forget_rating_voters() from public;
revoke all on function forget_rating_voters() from anon, authenticated;
grant execute on function station_reports_summary(text, integer) to anon, authenticated, service_role;
grant execute on function report_station(text, smallint[], text) to anon, authenticated, service_role;
grant execute on function forget_rating_voters() to service_role;
