-- Eventos do lembrete de apoio: mostrado, aberto e chave Pix copiada.
-- Só totais por dia, como os outros eventos.

create or replace function public.track_event(p_name text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if p_name not in ('instalar_toque', 'instalar_aceito', 'app_instalado', 'privacidade_aceita', 'privacidade_recusada',
                    'nota_1', 'nota_2', 'nota_3', 'nota_4', 'nota_5',
                    'apoio_aviso', 'apoio_aberto', 'pix_copiado') then
    return;
  end if;
  insert into public.usage_events as e (day, name, count) values (v_day, p_name, 1)
    on conflict (day, name) do update set count = e.count + 1;
end;
$$;

revoke all on function public.track_event(text) from public;
grant execute on function public.track_event(text) to anon, authenticated, service_role;
