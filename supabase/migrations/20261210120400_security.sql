-- =============================================================================
-- Acesso.
--
-- Os dados da vertente Live são públicos (status do metrô), então leitura é
-- liberada para anon e authenticated. Escrita: ninguém pela API. A única
-- porta é ingest_snapshot, executável só pela service_role (o coletor).
-- =============================================================================

alter table operators           enable row level security;
alter table lines               enable row level security;
alter table status_catalog      enable row level security;
alter table collector_runs      enable row level security;
alter table line_status_periods enable row level security;
alter table line_incidents      enable row level security;

create policy "leitura pública" on operators           for select to anon, authenticated using (true);
create policy "leitura pública" on lines               for select to anon, authenticated using (true);
create policy "leitura pública" on status_catalog      for select to anon, authenticated using (true);
create policy "leitura pública" on collector_runs      for select to anon, authenticated using (true);
create policy "leitura pública" on line_status_periods for select to anon, authenticated using (true);
create policy "leitura pública" on line_incidents      for select to anon, authenticated using (true);

grant select on
  operators, lines, status_catalog, collector_runs, line_status_periods, line_incidents,
  line_status_current, line_incident_timeline
to anon, authenticated;

-- Funções nascem executáveis por PUBLIC no Postgres; fecha a de escrita.
revoke all on function ingest_snapshot(jsonb) from public, anon, authenticated;
grant execute on function ingest_snapshot(jsonb) to service_role;

grant execute on function
  line_status_at(timestamptz),
  line_availability(timestamptz, timestamptz),
  line_status_heatmap(timestamptz, timestamptz, smallint)
to anon, authenticated, service_role;
