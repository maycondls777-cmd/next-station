-- Contagem de uso do site, sem cookies e sem guardar dado pessoal.
--
-- - Visitas (páginas vistas) e visitantes únicos POR DIA (fuso de São Paulo).
-- - Visitante = hash de (sal do dia + IP + navegador). O sal é sorteado a
--   cada dia e apagado no dia seguinte, junto com os hashes: depois disso não
--   há como ligar um hash a uma pessoa nem seguir alguém de um dia para outro.
-- - O IP e o navegador só passam pela função; nunca são gravados.
-- - Ficam guardados só os totais: por dia, por página e por site de origem.
--
-- Leitura só pelo servidor (service role / painel); o site chama apenas
-- track_pageview.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.usage_daily (
  day date primary key,
  views integer not null default 0,
  visitors integer not null default 0
);

create table if not exists public.usage_paths (
  day date not null,
  path text not null,
  views integer not null default 0,
  primary key (day, path)
);

create table if not exists public.usage_referrers (
  day date not null,
  host text not null,
  views integer not null default 0,
  primary key (day, host)
);

-- Temporárias: só o dia de hoje (e ontem, para a virada do dia).
create table if not exists public.usage_salts (
  day date primary key,
  salt bytea not null
);

create table if not exists public.usage_visitors (
  day date not null,
  hash text not null,
  primary key (day, hash)
);

alter table public.usage_daily enable row level security;
alter table public.usage_paths enable row level security;
alter table public.usage_referrers enable row level security;
alter table public.usage_salts enable row level security;
alter table public.usage_visitors enable row level security;
-- Sem políticas: anon e authenticated não leem nem escrevem direto.
revoke all on public.usage_daily, public.usage_paths, public.usage_referrers, public.usage_salts, public.usage_visitors
  from anon, authenticated;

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
  d date := (now() at time zone 'America/Sao_Paulo')::date;
  s bytea;
  h text;
  is_new integer;
  path text := left(coalesce(nullif(p_path, ''), '/'), 120);
  ref text := lower(left(nullif(p_referrer_host, ''), 80));
begin
  if path !~ '^/' then
    return;
  end if;

  insert into public.usage_salts (day, salt) values (d, extensions.gen_random_bytes(32))
    on conflict (day) do nothing;
  select salt into s from public.usage_salts where day = d;

  h := encode(extensions.digest(s || convert_to(coalesce(p_ip, '') || '|' || left(coalesce(p_user_agent, ''), 300), 'UTF8'), 'sha256'), 'hex');
  insert into public.usage_visitors (day, hash) values (d, h) on conflict do nothing;
  get diagnostics is_new = row_count;

  insert into public.usage_daily as u (day, views, visitors) values (d, 1, is_new)
    on conflict (day) do update set views = u.views + 1, visitors = u.visitors + excluded.visitors;
  insert into public.usage_paths as u (day, path, views) values (d, path, 1)
    on conflict (day, path) do update set views = u.views + 1;
  if ref is not null and ref ~ '^[a-z0-9.-]+$' then
    insert into public.usage_referrers as u (day, host, views) values (d, ref, 1)
      on conflict (day, host) do update set views = u.views + 1;
  end if;

  -- Esquece sal e hashes de dias anteriores.
  delete from public.usage_salts where day < d - 1;
  delete from public.usage_visitors where day < d;
end;
$$;

revoke all on function public.track_pageview(text, text, text, text) from public;
grant execute on function public.track_pageview(text, text, text, text) to anon, authenticated, service_role;

-- Resumo para o relatório diário (só service role).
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
                      from (select host, views from public.usage_referrers where day = p_day order by views desc limit 5) t)
  );
$$;

revoke all on function public.usage_report(date) from public, anon, authenticated;
grant execute on function public.usage_report(date) to service_role;
