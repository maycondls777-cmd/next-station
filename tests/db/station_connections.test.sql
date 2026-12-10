-- station_connections: carga real, restrições e acesso.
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

select pg_temp.eq(
  (select walking_seconds from station_connections where from_station = 'consolacao' and to_station = 'paulista'),
  300, 'Consolação–Paulista cadastrada');

select pg_temp.fails($$insert into station_connections (from_station, to_station, connection_type, walking_seconds) values ('paulista', 'consolacao', 'walkway', 300)$$, 'par fora de ordem');
select pg_temp.fails($$insert into station_connections (from_station, to_station, connection_type, walking_seconds) values ('consolacao', 'paulista', 'walkway', 300)$$, 'par repetido');
select pg_temp.fails($$insert into station_connections (from_station, to_station, connection_type, walking_seconds) values ('luz', 'se', 'teletransporte', 300)$$, 'tipo inválido');
select pg_temp.fails($$insert into station_connections (from_station, to_station, connection_type, walking_seconds) values ('luz', 'se', 'walkway', 5)$$, 'tempo absurdo');
select pg_temp.fails($$insert into station_connections (from_station, to_station, connection_type, walking_seconds) values ('aaa-nao-existe', 'se', 'walkway', 300)$$, 'estação inexistente');

set local role anon;
select pg_temp.eq((select count(*) >= 1 from station_connections), true, 'anon lê conexões');
do $$
begin
  insert into station_connections (from_station, to_station, connection_type, walking_seconds) values ('luz', 'se', 'walkway', 300);
  raise exception 'FALHOU: anon conseguiu gravar';
exception when insufficient_privilege then null;
end $$;
reset role;

rollback;
