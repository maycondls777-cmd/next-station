-- =============================================================================
-- Mais tempo para a rodada do coletor: 30 s → 60 s.
--
-- A fonte da TIC Trens (linhas 6, 10, 11, 12 e 13) monta a resposta na hora e
-- leva de 6 a mais de 40 s; com 25 s, metade das rodadas perdia essas linhas.
-- A Edge Function dá até 50 s a essa fonte (TIC_LINES_TIMEOUT_MS) e 15 s às
-- demais. O cron continua a cada 2 minutos, então as rodadas não se sobrepõem
-- (e ingest_snapshot serializa a gravação de qualquer forma).
-- =============================================================================

do $migration$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
     or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise notice 'pg_cron/pg_net indisponíveis: nada a alterar';
    return;
  end if;

  -- cron.schedule com o mesmo nome substitui o comando do job existente.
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
        timeout_milliseconds := 60000
      );
    $job$
  );
end;
$migration$;
