-- =============================================================================
-- station_connections: conexões a pé entre estações DIFERENTES.
--
-- Baldeação na mesma estação (Luz, Sé, Brás...) já sai de line_stations: a
-- estação aparece em mais de uma linha. Esta tabela cobre o caso em que a
-- integração liga duas estações com nomes e pontos distintos, como Paulista
-- (Linha 4) e Consolação (Linha 2), ligadas por um túnel de pedestres.
--
-- Só entra conexão real e conhecida. walking_seconds é estimativa quando
-- is_estimate = true (não há tempo oficial publicado).
-- =============================================================================

create table station_connections (
  id              bigint generated always as identity primary key,
  from_station    text not null references stations (id) on delete cascade,
  to_station      text not null references stations (id) on delete cascade,
  connection_type text not null check (connection_type in ('pedestrian_tunnel', 'walkway', 'street')),
  walking_seconds integer not null check (walking_seconds between 30 and 1800),
  is_estimate     boolean not null default true,
  accessible      boolean,
  note            text,
  created_at      timestamptz not null default now(),
  -- uma linha por par, guardado em ordem (a < b); vale nos dois sentidos
  check (from_station < to_station),
  unique (from_station, to_station)
);

comment on table station_connections is
  'Conexões a pé entre estações diferentes (valem nos dois sentidos). Baldeação na mesma estação vem de line_stations.';

alter table station_connections enable row level security;
create policy "leitura pública" on station_connections for select to anon, authenticated using (true);
revoke all on table station_connections from anon, authenticated;
grant select on station_connections to anon, authenticated;

-- Paulista (L4) <-> Consolação (L2): integração gratuita por túnel de
-- pedestres. ~270 m em linha reta entre os pontos do cadastro; o percurso
-- interno é mais longo, daí a estimativa de 5 minutos.
insert into station_connections (from_station, to_station, connection_type, walking_seconds, is_estimate, note)
select 'consolacao', 'paulista', 'pedestrian_tunnel', 300, true, 'Túnel de pedestres entre as linhas 2 e 4; tempo estimado.'
where exists (select 1 from stations where id = 'consolacao')
  and exists (select 1 from stations where id = 'paulista')
on conflict (from_station, to_station) do nothing;
