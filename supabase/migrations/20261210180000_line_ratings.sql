-- =============================================================================
-- Avaliações dos usuários: "como está a linha agora?".
--
-- É percepção de quem está viajando, NÃO situação oficial: o front mostra as
-- duas coisas separadas e rotuladas. Cada avaliação tem duas respostas:
--   lotação: 1 tranquila · 2 normal · 3 cheia · 4 lotada
--   fluxo:   1 normal · 2 lento · 3 parado
--
-- Escrita só pela função rate_line (a tabela não tem política para anon):
--   - uma avaliação por aparelho e linha a cada 10 minutos;
--   - no máximo 6 por IP e linha a cada 10 minutos (redes compartilhadas);
--   - aparelho e IP são guardados só como hash, e apagados depois de 1 dia.
-- Leitura só agregada, por line_ratings_summary.
-- =============================================================================

create table line_ratings (
  id          bigint generated always as identity primary key,
  line_id     smallint not null references lines (id),
  crowding    smallint not null check (crowding between 1 and 4),
  flow        smallint not null check (flow between 1 and 3),
  client_hash text check (client_hash ~ '^[0-9a-f]{64}$'),
  ip_hash     text check (ip_hash ~ '^[0-9a-f]{64}$'),
  created_at  timestamptz not null default now()
);

comment on table line_ratings is
  'Avaliações dos usuários (percepção, não situação oficial). Hashes apagados após 1 dia.';

create index line_ratings_recent on line_ratings (line_id, created_at desc);
create index line_ratings_client on line_ratings (client_hash, line_id, created_at desc)
  where client_hash is not null;
create index line_ratings_ip on line_ratings (ip_hash, line_id, created_at desc)
  where ip_hash is not null;

alter table line_ratings enable row level security;
-- Sem políticas e sem privilégios: anon e authenticated não leem nem escrevem
-- direto (o Supabase dá privilégios padrão em tabelas novas do schema public).
revoke all on table line_ratings from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Resumo dos últimos N minutos (padrão 30), por linha. Só contagens.
-- -----------------------------------------------------------------------------
create function line_ratings_summary(p_minutes integer default 30)
returns table (
  line_id   smallint,
  total     bigint,
  tranquila bigint,
  normal    bigint,
  cheia     bigint,
  lotada    bigint,
  fluindo   bigint,
  lento     bigint,
  parado    bigint,
  last_at   timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select r.line_id,
         count(*),
         count(*) filter (where r.crowding = 1),
         count(*) filter (where r.crowding = 2),
         count(*) filter (where r.crowding = 3),
         count(*) filter (where r.crowding = 4),
         count(*) filter (where r.flow = 1),
         count(*) filter (where r.flow = 2),
         count(*) filter (where r.flow = 3),
         max(r.created_at)
  from line_ratings r
  where r.created_at > now() - make_interval(mins => least(greatest(coalesce(p_minutes, 30), 1), 180))
  group by r.line_id
  order by r.line_id;
$$;

-- -----------------------------------------------------------------------------
-- Envio. Devolve {ok: true} ou {ok: false, reason, retry_after_s}.
-- p_client: identificador aleatório que o navegador guarda (não é pessoal).
-- O IP vem do cabeçalho que a API do Supabase repassa; fora dela fica vazio.
-- -----------------------------------------------------------------------------
create function rate_line(p_line_id smallint, p_crowding smallint, p_flow smallint, p_client text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_window constant interval := interval '10 minutes';
  v_ip text;
  v_client_hash text;
  v_ip_hash text;
  v_last timestamptz;
  v_ip_count integer;
begin
  if p_client is null or p_client !~ '^[A-Za-z0-9-]{16,64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_client');
  end if;
  if p_crowding is null or p_crowding not between 1 and 4
     or p_flow is null or p_flow not between 1 and 3 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_answer');
  end if;
  if not exists (select 1 from lines where id = p_line_id and is_active) then
    return jsonb_build_object('ok', false, 'reason', 'unknown_line');
  end if;

  v_ip := btrim(split_part(coalesce(
            nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''),
          ',', 1));
  v_client_hash := encode(sha256(convert_to('client:' || p_client, 'UTF8')), 'hex');
  v_ip_hash := case when v_ip = '' then null
                    else encode(sha256(convert_to('ip:' || v_ip, 'UTF8')), 'hex') end;

  -- Serializa envios do mesmo aparelho para a mesma linha.
  perform pg_advisory_xact_lock(hashtext('line_ratings:' || v_client_hash || ':' || p_line_id));

  select max(created_at) into v_last
  from line_ratings
  where client_hash = v_client_hash and line_id = p_line_id
    and created_at > now() - v_window;
  if v_last is not null then
    return jsonb_build_object('ok', false, 'reason', 'too_soon',
      'retry_after_s', ceil(extract(epoch from (v_last + v_window - now())))::integer);
  end if;

  if v_ip_hash is not null then
    select count(*) into v_ip_count
    from line_ratings
    where ip_hash = v_ip_hash and line_id = p_line_id
      and created_at > now() - v_window;
    if v_ip_count >= 6 then
      return jsonb_build_object('ok', false, 'reason', 'too_many_from_network');
    end if;
  end if;

  insert into line_ratings (line_id, crowding, flow, client_hash, ip_hash)
  values (p_line_id, p_crowding, p_flow, v_client_hash, v_ip_hash);

  return jsonb_build_object('ok', true);
end;
$$;

-- Apaga os hashes com mais de 1 dia (as contagens ficam).
create function forget_rating_voters()
returns integer
language sql
volatile
security definer
set search_path = public
as $$
  with done as (
    update line_ratings set client_hash = null, ip_hash = null
    where created_at < now() - interval '1 day'
      and (client_hash is not null or ip_hash is not null)
    returning 1
  )
  select count(*)::integer from done;
$$;

revoke all on function line_ratings_summary(integer) from public;
revoke all on function rate_line(smallint, smallint, smallint, text) from public;
revoke all on function forget_rating_voters() from public;
-- O Supabase dá execução padrão a anon/authenticated em funções novas.
revoke all on function forget_rating_voters() from anon, authenticated;
grant execute on function line_ratings_summary(integer) to anon, authenticated, service_role;
grant execute on function rate_line(smallint, smallint, smallint, text) to anon, authenticated, service_role;
grant execute on function forget_rating_voters() to service_role;

do $migration$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron indisponível: limpeza dos hashes não agendada';
    return;
  end if;
  perform cron.schedule('next-station-forget-rating-voters', '23 * * * *',
                        'select public.forget_rating_voters()');
end;
$migration$;
