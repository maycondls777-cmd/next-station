-- station_reports: envio pela função, validação, limites, resumo, acesso e limpeza.
begin;

create function pg_temp.eq(actual anyelement, expected anyelement, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FALHOU: % — esperado %, obtido %', label, expected, actual;
  end if;
end $$;

create function pg_temp.rep(station text, issues smallint[], client text)
returns jsonb language sql as $$ select report_station(station, issues, client) $$;

delete from station_reports;

-- Envio simples: escada rolante parada + estação lotada.
select pg_temp.eq(pg_temp.rep('se', '{2,1}', 'aparelho-aaaaaaaaaaaa') ->> 'ok', 'true', 'primeiro relato aceito');
select pg_temp.eq((select issues from station_reports), '{1,2}'::smallint[], 'itens guardados ordenados');
select pg_temp.eq((select client_hash ~ '^[0-9a-f]{64}$' from station_reports), true, 'aparelho só como hash');

-- Mesmo aparelho e estação em 10 min: recusado. Outra estação: aceito.
select pg_temp.eq(pg_temp.rep('se', '{0}', 'aparelho-aaaaaaaaaaaa') ->> 'reason', 'too_soon', 'segundo relato em 10 min');
select pg_temp.eq(pg_temp.rep('luz', '{3}', 'aparelho-aaaaaaaaaaaa') ->> 'ok', 'true', 'outra estação aceita');

-- Validação.
select pg_temp.eq(pg_temp.rep('se', '{0,2}', 'aparelho-bbbbbbbbbbbb') ->> 'reason', 'invalid_answer', '"tudo normal" com problema');
select pg_temp.eq(pg_temp.rep('se', '{9}', 'aparelho-bbbbbbbbbbbb') ->> 'reason', 'invalid_answer', 'item inexistente');
select pg_temp.eq(pg_temp.rep('se', '{}', 'aparelho-bbbbbbbbbbbb') ->> 'reason', 'invalid_answer', 'sem itens');
select pg_temp.eq(pg_temp.rep('se', null, 'aparelho-bbbbbbbbbbbb') ->> 'reason', 'invalid_answer', 'itens nulos');
select pg_temp.eq(pg_temp.rep('nao-existe', '{1}', 'aparelho-bbbbbbbbbbbb') ->> 'reason', 'unknown_station', 'estação inexistente');
select pg_temp.eq(pg_temp.rep('se', '{1}', 'curto') ->> 'reason', 'invalid_client', 'identificador inválido');
select pg_temp.eq(pg_temp.rep('se', '{2,2,2}', 'aparelho-cccccccccccc') ->> 'ok', 'true', 'itens repetidos viram um');
select pg_temp.eq((select issues from station_reports where station_id = 'se' order by id desc limit 1), '{2}'::smallint[], 'sem repetição');

-- Limite por rede.
select set_config('request.headers', '{"x-forwarded-for": "203.0.113.9"}', true);
select pg_temp.rep('paulista', '{0}', 'rede-aparelho-00000' || n) from generate_series(1, 6) n;
select pg_temp.eq(pg_temp.rep('paulista', '{0}', 'rede-aparelho-000007') ->> 'reason', 'too_many_from_network', 'sétimo do mesmo IP');
select set_config('request.headers', '', true);

-- Resumo.
select pg_temp.eq((select total || '/' || lotada || '/' || escada from station_reports_summary('se')), '2/1/2', 'Sé: 2 relatos, 1 lotada, 2 escada');
select pg_temp.eq((select elevador from station_reports_summary('luz')), 1::bigint, 'Luz: elevador');
select pg_temp.eq((select normal from station_reports_summary('paulista')), 6::bigint, 'Paulista: 6 tudo normal');
select pg_temp.eq((select count(*) from station_reports_summary('republica')), 0::bigint, 'sem relatos: sem linha');
update station_reports set created_at = now() - interval '90 minutes' where station_id = 'luz';
select pg_temp.eq((select count(*) from station_reports_summary('luz')), 0::bigint, 'mais de 60 min não entra');
select pg_temp.eq((select total from station_reports_summary('luz', 120)), 1::bigint, 'janela de 120 min inclui');

-- Limpeza cobre os relatos de estação.
update station_reports set created_at = now() - interval '2 days' where station_id = 'luz';
select pg_temp.eq(forget_rating_voters() >= 1, true, 'limpeza roda');
select pg_temp.eq((select client_hash is null and ip_hash is null from station_reports where station_id = 'luz'), true, 'hashes apagados');

-- Acesso.
select pg_temp.eq(has_table_privilege('anon', 'station_reports', 'select'), false, 'anon não lê a tabela');
select pg_temp.eq(has_table_privilege('anon', 'station_reports', 'insert'), false, 'anon não insere direto');
select pg_temp.eq(has_function_privilege('anon', 'report_station(text, smallint[], text)', 'execute'), true, 'anon relata');
select pg_temp.eq(has_function_privilege('anon', 'station_reports_summary(text, integer)', 'execute'), true, 'anon lê o resumo');
select pg_temp.eq(has_function_privilege('anon', 'forget_rating_voters()', 'execute'), false, 'anon não chama a limpeza');

rollback;
