-- Papéis públicos: só leitura onde é pública; escrita só pelas funções.
begin;

create function pg_temp.eq(actual anyelement, expected anyelement, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FALHOU: % — esperado %, obtido %', label, expected, actual;
  end if;
end $$;

-- Nenhuma tabela/view do public com escrita para anon ou authenticated.
select pg_temp.eq(
  (select string_agg(c.relname || '/' || r, ', ' order by c.relname)
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   cross join unnest(array['anon', 'authenticated']) r
   where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
     and (has_table_privilege(r, c.oid, 'INSERT') or has_table_privilege(r, c.oid, 'UPDATE')
       or has_table_privilege(r, c.oid, 'DELETE') or has_table_privilege(r, c.oid, 'TRUNCATE'))),
  null::text, 'sem escrita para anon/authenticated');

-- Leitura pública continua.
select pg_temp.eq(has_table_privilege('anon', 'line_status_current', 'SELECT'), true, 'anon lê situação atual');
select pg_temp.eq(has_table_privilege('anon', 'stations', 'SELECT'), true, 'anon lê estações');
-- Dados com hash de aparelho/IP: fechados.
select pg_temp.eq(has_table_privilege('anon', 'line_ratings', 'SELECT'), false, 'anon não lê line_ratings');

-- Funções: só as públicas por desenho.
select pg_temp.eq(has_function_privilege('anon', 'ingest_snapshot(jsonb)', 'EXECUTE'), false, 'anon não grava leitura');
select pg_temp.eq(has_function_privilege('anon', 'set_updated_at()', 'EXECUTE'), false, 'anon não chama gatilho');
select pg_temp.eq(has_function_privilege('anon', 'rate_line(smallint, smallint, smallint, text)', 'EXECUTE'), true, 'anon avalia (com limites)');

-- Escrita de verdade, como anon: recusada.
set local role anon;
do $$
begin
  insert into operators (id, name) values ('zz', 'x');
  raise exception 'FALHOU: anon inseriu em operators';
exception when insufficient_privilege then null;
end $$;
do $$
begin
  truncate collector_runs;
  raise exception 'FALHOU: anon truncou collector_runs';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Objeto novo nasce fechado.
create table zz_new (id int);
select pg_temp.eq(has_table_privilege('anon', 'zz_new', 'SELECT'), false, 'tabela nova sem acesso público');

rollback;
