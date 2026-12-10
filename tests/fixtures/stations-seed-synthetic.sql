-- Gerado por scripts/import-stations.ts. Não edite à mão: rode o script de novo.
-- Fonte: OpenStreetMap (© colaboradores do OpenStreetMap, ODbL), lido em 2026-12-10T00:00:00.000Z.

insert into lines (id, name, color_hex, operator_id, mode) values
  (1, 'Azul', '#0455a1', 'metro', 'metro'),
  (3, 'Vermelha', '#ee372f', 'metro', 'metro'),
  (7, 'Rubi', '#ca016b', 'cptm', 'commuter_rail')
on conflict (id) do nothing;

insert into stations (id, name, lat, lon, osm_ref) values
  ('agua-branca', 'Água Branca', -23.52, -46.69, 'way/50'),
  ('bras', 'Brás', -23.545, -46.616, 'node/6'),
  ('luz', 'Luz', -23.5355, -46.635, 'node/1'),
  ('palmeiras-barra-funda', 'Palmeiras-Barra Funda', -23.526, -46.667, 'node/8'),
  ('pedro-ii', 'Pedro II', -23.55, -46.627, 'node/5'),
  ('sao-bento', 'São Bento', -23.544, -46.634, 'node/2'),
  ('se', 'Sé', -23.5503, -46.6339, 'node/3')
on conflict (id) do update set
  name = excluded.name, lat = excluded.lat, lon = excluded.lon, osm_ref = excluded.osm_ref
where (stations.name, stations.lat, stations.lon, stations.osm_ref)
  is distinct from (excluded.name, excluded.lat, excluded.lon, excluded.osm_ref);

delete from line_stations where line_id in (1, 3, 7);

insert into line_stations (line_id, station_id, seq) values
  (1, 'luz', 1),
  (1, 'sao-bento', 2),
  (1, 'se', 3),
  (3, 'se', 1),
  (3, 'pedro-ii', 2),
  (3, 'bras', 3),
  (7, 'luz', 1),
  (7, 'palmeiras-barra-funda', 2),
  (7, 'agua-branca', 3);
