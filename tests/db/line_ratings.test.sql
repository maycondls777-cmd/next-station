-- line_ratings: envio pela função, limites, resumo agregado, acesso e limpeza.
begin;

create function pg_temp.eq(actual anyelement, expected anyelement, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FALHOU: % — esperado %, obtido %', label, expected, actual;
  end if;
end $$;

create function pg_temp.rate(line smallint, crowding smallint, flow smallint, client text)
returns jsonb language sql as $$ select rate_line(line, crowding, flow, client) $$;

delete from line_ratings;

-- Envio simples, sem IP (fora da API).
select pg_temp.eq(pg_temp.rate(1::smallint, 3::smallint, 2::smallint, 'aparelho-aaaaaaaaaaaa') ->> 'ok', 'true', 'primeira avaliação aceita');
select pg_temp.eq((select count(*) from line_ratings), 1::bigint, 'gravou uma linha');
select pg_temp.eq((select client_hash ~ '^[0-9a-f]{64}$' from line_ratings), true, 'aparelho guardado só como hash');

-- Mesmo aparelho, mesma linha, dentro de 10 min: recusado com espera.
select pg_temp.eq(pg_temp.rate(1::smallint, 1::smallint, 1::smallint, 'aparelho-aaaaaaaaaaaa') ->> 'reason', 'too_soon', 'segunda avaliação em 10 min');
select pg_temp.eq((pg_temp.rate(1::smallint, 1::smallint, 1::smallint, 'aparelho-aaaaaaaaaaaa') ->> 'retry_after_s')::int between 1 and 600, true, 'informa a espera');
-- Outra linha, mesmo aparelho: aceito.
select pg_temp.eq(pg_temp.rate(3::smallint, 4::smallint, 3::smallint, 'aparelho-aaaaaaaaaaaa') ->> 'ok', 'true', 'outra linha aceita');

-- Respostas inválidas.
select pg_temp.eq(pg_temp.rate(1::smallint, 5::smallint, 1::smallint, 'aparelho-bbbbbbbbbbbb') ->> 'reason', 'invalid_answer', 'lotação fora da escala');
select pg_temp.eq(pg_temp.rate(1::smallint, 1::smallint, 0::smallint, 'aparelho-bbbbbbbbbbbb') ->> 'reason', 'invalid_answer', 'fluxo fora da escala');
select pg_temp.eq(pg_temp.rate(99::smallint, 1::smallint, 1::smallint, 'aparelho-bbbbbbbbbbbb') ->> 'reason', 'unknown_line', 'linha inexistente');
select pg_temp.eq(pg_temp.rate(1::smallint, 1::smallint, 1::smallint, 'curto') ->> 'reason', 'invalid_client', 'identificador inválido');
select pg_temp.eq(pg_temp.rate(1::smallint, 1::smallint, 1::smallint, 'x''; drop table lines; --aaaaaaaa') ->> 'reason', 'invalid_client', 'identificador com caracteres proibidos');

-- Limite por rede: 6 aparelhos do mesmo IP na mesma linha, o 7º é recusado.
select set_config('request.headers', '{"x-forwarded-for": "203.0.113.7, 10.0.0.1"}', true);
select pg_temp.rate(2::smallint, 2::smallint, 1::smallint, 'rede-aparelho-00000' || n) from generate_series(1, 6) n;
select pg_temp.eq(pg_temp.rate(2::smallint, 2::smallint, 1::smallint, 'rede-aparelho-000007') ->> 'reason', 'too_many_from_network', 'sétimo do mesmo IP');
select pg_temp.eq((select count(distinct ip_hash) from line_ratings where line_id = 2), 1::bigint, 'IP guardado só como hash');
select pg_temp.eq((select bool_and(ip_hash <> encode(sha256(convert_to('203.0.113.7', 'UTF8')), 'hex')) from line_ratings where line_id = 2), true, 'hash do IP com prefixo');
select set_config('request.headers', '', true);

-- Resumo dos últimos 30 min.
select pg_temp.eq((select total from line_ratings_summary() where line_id = 1), 1::bigint, 'linha 1: 1 avaliação');
select pg_temp.eq((select cheia || '/' || lento from line_ratings_summary() where line_id = 1), '1/1', 'linha 1: cheia e lenta');
select pg_temp.eq((select total || '/' || normal || '/' || fluindo from line_ratings_summary() where line_id = 2), '6/6/6', 'linha 2: 6 avaliações');
select pg_temp.eq((select lotada || '/' || parado from line_ratings_summary() where line_id = 3), '1/1', 'linha 3: lotada e parada');

-- Avaliações antigas saem do resumo.
update line_ratings set created_at = now() - interval '45 minutes' where line_id = 3;
select pg_temp.eq((select count(*) from line_ratings_summary() where line_id = 3), 0::bigint, 'mais de 30 min não entra');
select pg_temp.eq((select total from line_ratings_summary(60) where line_id = 3), 1::bigint, 'janela de 60 min inclui');

-- Limpeza: hashes com mais de 1 dia somem, a avaliação fica.
update line_ratings set created_at = now() - interval '2 days' where line_id = 3;
select pg_temp.eq(forget_rating_voters(), 1, 'um registro anonimizado');
select pg_temp.eq((select client_hash is null and ip_hash is null from line_ratings where line_id = 3), true, 'hashes apagados');
select pg_temp.eq((select count(*) from line_ratings), 8::bigint, 'avaliações mantidas');

-- Acesso: anon não lê a tabela nem chama a limpeza; chama envio e resumo.
select pg_temp.eq(has_table_privilege('anon', 'line_ratings', 'select'), false, 'anon não lê a tabela');
select pg_temp.eq(has_table_privilege('anon', 'line_ratings', 'insert'), false, 'anon não insere direto');
select pg_temp.eq(has_function_privilege('anon', 'rate_line(smallint, smallint, smallint, text)', 'execute'), true, 'anon envia avaliação');
select pg_temp.eq(has_function_privilege('anon', 'line_ratings_summary(integer)', 'execute'), true, 'anon lê o resumo');
select pg_temp.eq(has_function_privilege('anon', 'forget_rating_voters()', 'execute'), false, 'anon não chama a limpeza');

rollback;
