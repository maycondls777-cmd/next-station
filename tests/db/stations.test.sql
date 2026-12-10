-- stations / line_stations: carga gerada pelo importador (rede sintética de
-- tests/fixtures), idempotência, restrições e acesso.
begin;

create function pg_temp.eq(actual anyelement, expected anyelement, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FALHOU: % — esperado %, obtido %', label, expected, actual;
  end if;
end $$;

create function pg_temp.fails(stmt text, label text)
returns void language plpgsql as $$
begin
  execute stmt;
  raise exception 'FALHOU: % — deveria ter sido recusado', label;
exception
  when check_violation or unique_violation or foreign_key_violation or not_null_violation then null;
end $$;

-- A carga real (migration *_stations_data.sql) já passou pelas restrições ao
-- ser aplicada. Daqui em diante, só a rede sintética.
select pg_temp.eq((select count(*) > 100 from stations), true, 'carga real aplicada');
delete from line_stations;
delete from stations;

-- Carga duas vezes: o resultado tem de ser o mesmo.
\ir ../fixtures/stations-seed-synthetic.sql
\ir ../fixtures/stations-seed-synthetic.sql

select pg_temp.eq((select count(*) from stations), 7::bigint, '7 estações');
select pg_temp.eq((select count(*) from line_stations), 9::bigint, '9 posições em 3 linhas');

-- Linhas já cadastradas mantêm nome e cor oficiais; a 7 entra nova.
select pg_temp.eq((select color_hex from lines where id = 1), '#171796', 'linha 1 mantém a cor');
select pg_temp.eq((select operator_id || ' ' || mode from lines where id = 7), 'cptm commuter_rail', 'linha 7 da CPTM');

-- Baldeação: Luz em duas linhas, Sé em duas.
select pg_temp.eq(
  (select string_agg(line_id::text, ',' order by line_id) from line_stations where station_id = 'luz'),
  '1,7', 'Luz nas linhas 1 e 7');
select pg_temp.eq(
  (select string_agg(station_id, ',' order by seq) from line_stations where line_id = 3),
  'se,pedro-ii,bras', 'traçado da linha 3 em ordem');

-- Restrições.
select pg_temp.fails($$insert into stations (id, name, lat, lon) values ('Se', 'Sé', -23.55, -46.63)$$, 'slug com maiúscula');
select pg_temp.fails($$insert into stations (id, name, lat, lon) values ('x', 'X', 23.55, -46.63)$$, 'latitude trocada de sinal');
select pg_temp.fails($$insert into stations (id, name, lat, lon) values ('y', ' ', -23.55, -46.63)$$, 'nome vazio');
select pg_temp.fails($$insert into stations (id, name, lat, lon, osm_ref) values ('z', 'Z', -23.55, -46.63, '123')$$, 'osm_ref sem tipo');
select pg_temp.fails($$insert into stations (id, name, lat, lon, wikidata_id) values ('k', 'K', -23.55, -46.63, '123')$$, 'wikidata_id sem Q');
select pg_temp.fails($$insert into line_stations values (3, 'luz', 3)$$, 'seq repetida na linha');
select pg_temp.fails($$insert into line_stations values (3, 'se', 9)$$, 'estação repetida na linha');
select pg_temp.fails($$insert into line_stations values (3, 'luz', 0)$$, 'seq zero');
select pg_temp.fails($$insert into line_stations values (99, 'luz', 1)$$, 'linha inexistente');
select pg_temp.fails($$insert into line_stations values (3, 'nao-existe', 4)$$, 'estação inexistente');

-- Acesso: anon lê, não escreve.
set local role anon;
select pg_temp.eq((select count(*) from stations), 7::bigint, 'anon lê estações');
select pg_temp.eq((select count(*) from line_stations), 9::bigint, 'anon lê traçados');
do $$
begin
  insert into stations (id, name, lat, lon) values ('w', 'W', -23.5, -46.6);
  raise exception 'FALHOU: anon conseguiu gravar em stations';
exception when insufficient_privilege then null;
end $$;
reset role;

rollback;
