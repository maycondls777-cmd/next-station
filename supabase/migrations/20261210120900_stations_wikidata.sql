-- Estações também podem vir do Wikidata (CC0): guarda o item de origem,
-- para conferir ('Q123'). osm_ref continua para cargas do OpenStreetMap.
alter table stations
  add column wikidata_id text check (wikidata_id ~ '^Q[0-9]+$');

comment on column stations.wikidata_id is 'Item do Wikidata de onde veio a estação (Q123), quando a carga é do Wikidata.';
