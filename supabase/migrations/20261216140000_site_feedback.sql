-- Avaliação do site (nota de 1 a 5), pedida depois de 5 minutos de uso e no
-- máximo a cada 5 dias. Só o total de cada nota por dia; nada identifica quem votou.

create or replace function public.track_event(p_name text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if p_name not in ('instalar_toque', 'instalar_aceito', 'app_instalado', 'privacidade_aceita', 'privacidade_recusada',
                    'nota_1', 'nota_2', 'nota_3', 'nota_4', 'nota_5') then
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
    'events_today', (select coalesce(jsonb_object_agg(name, count), '{}') from public.usage_events where day = p_day and name not like 'nota\_%'),
    'events_total', (select coalesce(jsonb_object_agg(name, n), '{}')
                     from (select name, sum(count) n from public.usage_events where name not like 'nota\_%' group by name) t),
    'rating_today', (select jsonb_build_object('count', coalesce(sum(count), 0),
                       'avg', round(sum(substr(name, 6)::int * count)::numeric / nullif(sum(count), 0), 2))
                     from public.usage_events where day = p_day and name like 'nota\_%'),
    'rating_total', (select jsonb_build_object('count', coalesce(sum(count), 0),
                       'avg', round(sum(substr(name, 6)::int * count)::numeric / nullif(sum(count), 0), 2))
                     from public.usage_events where name like 'nota\_%')
  );
$$;

revoke all on function public.usage_report(date) from public, anon, authenticated;
grant execute on function public.usage_report(date) to service_role;
