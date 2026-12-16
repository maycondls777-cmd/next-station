-- Correção do track_pageview (variável "path" colidia com a coluna) e
-- contagem de eventos do site (ex.: toques em "Instalar"), também só totais
-- por dia. Tudo só depois de a pessoa aceitar o aviso de privacidade.

create or replace function public.track_pageview(
  p_path text,
  p_ip text,
  p_user_agent text,
  p_referrer_host text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'America/Sao_Paulo')::date;
  v_salt bytea;
  v_hash text;
  v_new integer;
  v_path text := left(coalesce(nullif(p_path, ''), '/'), 120);
  v_ref text := lower(left(nullif(p_referrer_host, ''), 80));
begin
  if v_path !~ '^/' then
    return;
  end if;

  insert into public.usage_salts (day, salt) values (v_day, extensions.gen_random_bytes(32))
    on conflict (day) do nothing;
  select s.salt into v_salt from public.usage_salts s where s.day = v_day;

  v_hash := encode(extensions.digest(v_salt || convert_to(coalesce(p_ip, '') || '|' || left(coalesce(p_user_agent, ''), 300), 'UTF8'), 'sha256'), 'hex');
  insert into public.usage_visitors (day, hash) values (v_day, v_hash) on conflict do nothing;
  get diagnostics v_new = row_count;

  insert into public.usage_daily as u (day, views, visitors) values (v_day, 1, v_new)
    on conflict (day) do update set views = u.views + 1, visitors = u.visitors + excluded.visitors;
  insert into public.usage_paths as u (day, path, views) values (v_day, v_path, 1)
    on conflict (day, path) do update set views = u.views + 1;
  if v_ref is not null and v_ref ~ '^[a-z0-9.-]+$' then
    insert into public.usage_referrers as u (day, host, views) values (v_day, v_ref, 1)
      on conflict (day, host) do update set views = u.views + 1;
  end if;

  delete from public.usage_salts s where s.day < v_day - 1;
  delete from public.usage_visitors v where v.day < v_day;
end;
$$;

create table if not exists public.usage_events (
  day date not null,
  name text not null,
  count integer not null default 0,
  primary key (day, name)
);
alter table public.usage_events enable row level security;
revoke all on public.usage_events from anon, authenticated;

-- Só nomes conhecidos; qualquer outro é ignorado.
create or replace function public.track_event(p_name text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if p_name not in ('instalar_toque', 'instalar_aceito', 'app_instalado', 'privacidade_aceita', 'privacidade_recusada') then
    return;
  end if;
  insert into public.usage_events as e (day, name, count) values (v_day, p_name, 1)
    on conflict (day, name) do update set count = e.count + 1;
end;
$$;

revoke all on function public.track_event(text) from public;
grant execute on function public.track_event(text) to anon, authenticated, service_role;

create or replace function public.usage_report(p_day date default (now() at time zone 'America/Sao_Paulo')::date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'day', p_day,
    'today', (select jsonb_build_object('views', views, 'visitors', visitors) from public.usage_daily where day = p_day),
    'yesterday', (select jsonb_build_object('views', views, 'visitors', visitors) from public.usage_daily where day = p_day - 1),
    'last7', (select jsonb_build_object('views', coalesce(sum(views), 0), 'visitors_sum', coalesce(sum(visitors), 0))
              from public.usage_daily where day > p_day - 7 and day <= p_day),
    'total', (select jsonb_build_object('views', coalesce(sum(views), 0), 'since', min(day)) from public.usage_daily),
    'top_pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', views) order by views desc), '[]')
                  from (select path, views from public.usage_paths where day = p_day order by views desc limit 5) t),
    'top_referrers', (select coalesce(jsonb_agg(jsonb_build_object('host', host, 'views', views) order by views desc), '[]')
                      from (select host, views from public.usage_referrers where day = p_day order by views desc limit 5) t),
    'events_today', (select coalesce(jsonb_object_agg(name, count), '{}') from public.usage_events where day = p_day),
    'events_total', (select coalesce(jsonb_object_agg(name, n), '{}') from (select name, sum(count) n from public.usage_events group by name) t)
  );
$$;

revoke all on function public.usage_report(date) from public, anon, authenticated;
grant execute on function public.usage_report(date) to service_role;
