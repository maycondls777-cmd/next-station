-- =============================================================================
-- Alertas por notificação (Web Push): "me avise quando a minha linha tiver
-- problema".
--
-- Sem contas: cada aparelho é uma inscrição do navegador (endpoint + chaves),
-- com as linhas que quer acompanhar. O endpoint é uma URL secreta e
-- imprevisível do serviço de push; quem a conhece é o dono da inscrição.
--
--   push_subscriptions  inscrições (só endpoint, chaves e linhas; nada pessoal)
--   push_line_state     última situação avisada de cada linha (anti-spam)
--   push_subscribe_log  tentativas por rede na última hora (hash, apagado em 1 h)
--
-- Chaves VAPID: geradas pela própria Edge Function na primeira vez e guardadas
-- no Vault (next_station_vapid_public / next_station_vapid_private). A privada
-- nunca sai do servidor; a pública é lida por push_vapid_public_key().
--
-- Regras do envio (push_due_alerts, chamada pelo coletor a cada rodada):
--   - só linhas com leitura recente (is_stale = false) e situação conhecida;
--   - avisa quando a linha ENTRA em falha, muda de falha, ou SAI da falha;
--     mudanças entre situações sem falha (normal ↔ encerrada) não avisam;
--   - no máximo um aviso por linha a cada 10 minutos: se a situação mudar de
--     novo nesse intervalo, o aviso seguinte leva a situação mais recente;
--   - a primeira leitura de uma linha só registra o estado (não avisa).
-- =============================================================================

create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  endpoint   text not null unique
             check (length(endpoint) <= 1024
                    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{86,88}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{21,24}$'),
  lines      smallint[] not null check (cardinality(lines) between 1 and 20),
  failures   smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table push_subscriptions is
  'Inscrições de notificação por aparelho (endpoint do serviço de push, chaves e linhas acompanhadas). Sem dados pessoais.';

create index push_subscriptions_lines on push_subscriptions using gin (lines);

create table push_line_state (
  line_id       smallint primary key references lines (id),
  status        line_status not null,
  is_disruption boolean not null,
  notified_at   timestamptz,
  updated_at    timestamptz not null default now()
);

create table push_subscribe_log (
  ip_hash    text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
create index push_subscribe_log_ip on push_subscribe_log (ip_hash, created_at);

alter table push_subscriptions enable row level security;
alter table push_line_state enable row level security;
alter table push_subscribe_log enable row level security;
revoke all on table push_subscriptions, push_line_state, push_subscribe_log from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Inscrever / atualizar as linhas de um aparelho. Devolve {ok} ou {ok:false, reason}.
-- -----------------------------------------------------------------------------
create function push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_lines smallint[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_lines smallint[];
  v_ip text;
  v_ip_hash text;
  v_count integer;
begin
  if p_endpoint is null or length(p_endpoint) > 1024
     or p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_endpoint');
  end if;
  if p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{86,88}$'
     or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{21,24}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_keys');
  end if;

  select array_agg(distinct i order by i) into v_lines from unnest(p_lines) as i;
  if v_lines is null or cardinality(v_lines) = 0 or cardinality(v_lines) > 20
     or exists (select 1 from unnest(v_lines) i
                where not exists (select 1 from lines l where l.id = i and l.is_active)) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_lines');
  end if;

  -- Até 20 inscrições novas ou alteradas por rede por hora.
  v_ip := btrim(split_part(coalesce(
            nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''),
          ',', 1));
  if v_ip <> '' then
    v_ip_hash := encode(sha256(convert_to('push-ip:' || v_ip, 'UTF8')), 'hex');
    delete from push_subscribe_log where created_at < now() - interval '1 hour';
    select count(*) into v_count from push_subscribe_log where ip_hash = v_ip_hash;
    if v_count >= 20 then
      return jsonb_build_object('ok', false, 'reason', 'too_many_from_network');
    end if;
    insert into push_subscribe_log (ip_hash) values (v_ip_hash);
  end if;

  insert into push_subscriptions (endpoint, p256dh, auth, lines)
  values (p_endpoint, p_p256dh, p_auth, v_lines)
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh,
        auth = excluded.auth,
        lines = excluded.lines,
        failures = 0,
        updated_at = now();

  return jsonb_build_object('ok', true, 'lines', to_jsonb(v_lines));
end;
$$;

-- Cancelar: quem tem o endpoint é o dono da inscrição.
create function push_unsubscribe(p_endpoint text)
returns jsonb
language sql
volatile
security definer
set search_path = public, pg_temp
as $$
  with d as (delete from push_subscriptions where endpoint = p_endpoint returning 1)
  select jsonb_build_object('ok', true, 'removed', (select count(*) from d));
$$;

-- -----------------------------------------------------------------------------
-- Chaves VAPID no Vault. O corpo plpgsql só é resolvido na execução, então a
-- migration roda num Postgres puro sem o schema vault (testes).
-- -----------------------------------------------------------------------------
create function push_vapid_public_key()
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v text;
begin
  select decrypted_secret into v from vault.decrypted_secrets where name = 'next_station_vapid_public';
  return v;
end;
$$;

-- Para a Edge Function: o par completo, ou null se ainda não existe.
create function push_vapid_keys()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_public text;
  v_private text;
begin
  select decrypted_secret into v_public from vault.decrypted_secrets where name = 'next_station_vapid_public';
  select decrypted_secret into v_private from vault.decrypted_secrets where name = 'next_station_vapid_private';
  if v_public is null or v_private is null then
    return null;
  end if;
  return jsonb_build_object('public', v_public, 'private', v_private);
end;
$$;

-- Guarda o par gerado pela Edge Function, só se ainda não houver um. Devolve o
-- par que ficou valendo (se duas rodadas gerarem ao mesmo tempo, vence a primeira).
create function push_vapid_store(p_public text, p_private text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
begin
  if p_public !~ '^[A-Za-z0-9_-]{86,88}$' or p_private !~ '^[A-Za-z0-9_-]{42,44}$' then
    raise exception 'chaves VAPID em formato inválido';
  end if;
  perform pg_advisory_xact_lock(hashtext('next_station_vapid'));
  if push_vapid_keys() is null then
    perform vault.create_secret(p_public, 'next_station_vapid_public', 'Chave pública VAPID (notificações)');
    perform vault.create_secret(p_private, 'next_station_vapid_private', 'Chave privada VAPID (notificações)');
  end if;
  return push_vapid_keys();
end;
$$;

-- -----------------------------------------------------------------------------
-- Avisos a enviar agora (e atualiza o estado avisado). Uma entrada por linha:
-- situação nova, a anterior e as inscrições que acompanham a linha.
-- -----------------------------------------------------------------------------
create function push_due_alerts()
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_cooldown constant interval := interval '10 minutes';
  c record;
  s push_line_state%rowtype;
  v_out jsonb := '[]'::jsonb;
  v_prev_label text;
  v_subs jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('next_station_push_due'));

  for c in
    select * from line_status_current
    where not is_stale and status is not null and status not in ('unavailable', 'unknown')
    order by line_id
  loop
    select * into s from push_line_state where line_id = c.line_id for update;

    if not found then
      insert into push_line_state (line_id, status, is_disruption)
      values (c.line_id, c.status, c.is_disruption);
      continue;
    end if;

    if s.status = c.status then
      continue;
    end if;

    -- Entre situações sem falha (normal, especial, encerrada): só registra.
    if not c.is_disruption and not s.is_disruption then
      update push_line_state
        set status = c.status, is_disruption = c.is_disruption, updated_at = now()
        where line_id = c.line_id;
      continue;
    end if;

    -- Avisou há pouco: espera; a próxima rodada leva a situação mais recente.
    if s.notified_at is not null and s.notified_at > now() - v_cooldown then
      continue;
    end if;

    select label into v_prev_label from status_catalog where status = s.status;
    update push_line_state
      set status = c.status, is_disruption = c.is_disruption, notified_at = now(), updated_at = now()
      where line_id = c.line_id;

    select coalesce(jsonb_agg(jsonb_build_object(
             'id', p.id, 'endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth)), '[]'::jsonb)
      into v_subs
      from push_subscriptions p
      where c.line_id = any (p.lines);

    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'line_id', c.line_id,
      'line_name', c.line_name,
      'status', c.status,
      'status_label', c.status_label,
      'is_disruption', c.is_disruption,
      'detail', nullif(btrim(coalesce(c.detail_text, c.status_text, '')), ''),
      'previous_status', s.status,
      'previous_label', v_prev_label,
      'subscriptions', v_subs
    ));
  end loop;

  return v_out;
end;
$$;

-- Resultado do envio: entregues zeram falhas; "não existe mais" (404/410) sai;
-- outras falhas contam, e na 5ª seguida a inscrição sai.
create function push_report(p_ok uuid[], p_gone uuid[], p_failed uuid[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_gone integer;
  v_dropped integer;
begin
  update push_subscriptions set failures = 0 where id = any (coalesce(p_ok, '{}')) and failures <> 0;
  delete from push_subscriptions where id = any (coalesce(p_gone, '{}'));
  get diagnostics v_gone = row_count;
  update push_subscriptions set failures = failures + 1 where id = any (coalesce(p_failed, '{}'));
  delete from push_subscriptions where failures >= 5;
  get diagnostics v_dropped = row_count;
  return jsonb_build_object('removed', v_gone + v_dropped);
end;
$$;

revoke all on function push_subscribe(text, text, text, smallint[]) from public;
revoke all on function push_unsubscribe(text) from public;
revoke all on function push_vapid_public_key() from public;
revoke all on function push_vapid_keys() from public, anon, authenticated;
revoke all on function push_vapid_store(text, text) from public, anon, authenticated;
revoke all on function push_due_alerts() from public, anon, authenticated;
revoke all on function push_report(uuid[], uuid[], uuid[]) from public, anon, authenticated;

grant execute on function push_subscribe(text, text, text, smallint[]) to anon, authenticated, service_role;
grant execute on function push_unsubscribe(text) to anon, authenticated, service_role;
grant execute on function push_vapid_public_key() to anon, authenticated, service_role;
grant execute on function push_vapid_keys() to service_role;
grant execute on function push_vapid_store(text, text) to service_role;
grant execute on function push_due_alerts() to service_role;
grant execute on function push_report(uuid[], uuid[], uuid[]) to service_role;
