-- =============================================================================
-- Rede (base do Route): estações e a ordem delas em cada linha.
--
--   stations       uma linha por estação física; baldeação = mesma estação
--                  em mais de uma linha (Luz, Sé, Paulista/Consolação à parte)
--   line_stations  o traçado: posição (seq) de cada estação na linha
--
-- Os dados vêm do OpenStreetMap (ODbL) pelo script scripts/import-stations.ts,
-- que gera uma migration de carga separada. `connections` (tempos entre
-- estações) fica para depois: o OSM não tem esses tempos.
-- =============================================================================

insert into operators (id, name) values ('cptm', 'CPTM')
on conflict (id) do nothing;

create table stations (
  -- slug estável a partir do nome: 'se', 'paulista', 'palmeiras-barra-funda'
  id         text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name       text not null check (btrim(name) <> ''),
  -- caixa larga em volta da Grande São Paulo: pega coordenada trocada
  lat        double precision not null check (lat between -24.3 and -23.0),
  lon        double precision not null check (lon between -47.3 and -46.0),
  -- de onde veio o ponto, para conferir no OSM ('node/123456')
  osm_ref    text check (osm_ref ~ '^(node|way|relation)/[0-9]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table stations is 'Estações físicas. id = slug do nome. Coordenadas do OpenStreetMap.';

create trigger stations_set_updated_at
  before update on stations
  for each row execute function set_updated_at();

create table line_stations (
  line_id    smallint not null references lines (id),
  station_id text not null references stations (id),
  seq        smallint not null check (seq >= 1),
  primary key (line_id, seq),
  unique (line_id, station_id)
);

comment on table line_stations is 'Traçado: ordem das estações em cada linha, de uma ponta à outra (seq 1..n).';

create index line_stations_station_idx on line_stations (station_id);

-- Acesso: leitura pública, escrita só por migration.
alter table stations      enable row level security;
alter table line_stations enable row level security;

create policy "leitura pública" on stations      for select to anon, authenticated using (true);
create policy "leitura pública" on line_stations for select to anon, authenticated using (true);

grant select on stations, line_stations to anon, authenticated;
