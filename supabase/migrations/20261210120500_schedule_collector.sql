-- =============================================================================
-- Agenda o coletor: pg_cron chama a Edge Function a cada 2 minutos via pg_net.
--
-- A URL do projeto e o segredo do coletor ficam no Vault (nada de segredo em
-- migration). Antes do primeiro disparo, rode UMA vez no SQL Editor:
--
--   select vault.create_secret('https://<ref>.supabase.co', 'next_station_project_url');
--   select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'next_station_collector_secret');
--
-- Sem pg_cron/pg_net (Postgres puro dos testes), esta migration não faz nada.
-- =============================================================================

do $migration$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron/pg_net indisponíveis: coletor não agendado';
    return;
  end if;

  create extension if not exists pg_cron;
  create extension if not exists pg_net with schema extensions;

  perform cron.schedule(
    'next-station-collect-live-status',
    '*/2 * * * *',
    $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets
                where name = 'next_station_project_url')
               || '/functions/v1/collect-live-status',
        headers := jsonb_build_object(
          'content-type', 'application/json',
          'x-collector-secret', (select decrypted_secret from vault.decrypted_secrets
                                 where name = 'next_station_collector_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 30000
      );
    $job$
  );

  -- Limpeza: as rodadas bem-sucedidas antigas não acrescentam nada (a
  -- cobertura já está nos períodos). Falhas ficam para sempre.
  perform cron.schedule(
    'next-station-prune-collector-runs',
    '17 4 * * *',
    $job$
      delete from public.collector_runs r
      where r.ok
        and r.observed_at < now() - interval '90 days'
        and not exists (select 1 from public.line_status_periods p where p.opened_by_run = r.id);
    $job$
  );
end;
$migration$;
