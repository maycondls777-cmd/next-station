-- push_alerts: inscrição, validação, limite por rede, regras de aviso, relatório
-- de envio, chaves VAPID (Vault simulado) e acesso.
begin;

create function pg_temp.eq(actual anyelement, expected anyelement, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FALHOU: % — esperado %, obtido %', label, expected, actual;
  end if;
end $$;

-- Situação atual de uma linha: fecha o período aberto e abre outro, lido agora.
create function pg_temp.set_status(p_line smallint, p_status line_status, p_detail text default null)
returns void language sql as $$
  update line_status_periods
    set ended_at = greatest(started_at, now() - interval '1 second'), end_reason = 'changed'
    where line_id = p_line and ended_at is null;
  insert into line_status_periods (line_id, status, status_text, detail_text, started_at, last_seen_at)
  values (p_line, p_status, p_status::text, p_detail, now(), now());
$$;

-- Chaves de teste no formato certo (não são chaves reais).
create function pg_temp.sub(n integer, lines smallint[])
returns jsonb language sql as $$
  select push_subscribe('https://fcm.googleapis.com/fcm/send/teste-' || n, repeat('B', 87), repeat('a', 22), lines)
$$;

delete from push_subscriptions;
delete from push_line_state;
delete from push_subscribe_log;

-- Inscrição.
select pg_temp.eq(pg_temp.sub(1, '{3,1,3}') ->> 'ok', 'true', 'inscrição aceita');
select pg_temp.eq((select lines from push_subscriptions), '{1,3}'::smallint[], 'linhas sem repetição, em ordem');
select pg_temp.eq(pg_temp.sub(1, '{9}') ->> 'ok', 'true', 'mesma inscrição atualiza');
select pg_temp.eq((select count(*) from push_subscriptions), 1::bigint, 'sem duplicar o aparelho');
select pg_temp.eq((select lines from push_subscriptions), '{9}'::smallint[], 'linhas trocadas');

-- Validação.
select pg_temp.eq(push_subscribe('https://exemplo.com/push/1', repeat('B', 87), repeat('a', 22), '{1}') ->> 'reason',
  'invalid_endpoint', 'serviço de push desconhecido');
select pg_temp.eq(push_subscribe('http://fcm.googleapis.com/fcm/send/x', repeat('B', 87), repeat('a', 22), '{1}') ->> 'reason',
  'invalid_endpoint', 'sem https');
select pg_temp.eq(push_subscribe('https://fcm.googleapis.com.exemplo.com/x', repeat('B', 87), repeat('a', 22), '{1}') ->> 'reason',
  'invalid_endpoint', 'domínio parecido');
select pg_temp.eq(push_subscribe('https://web.push.apple.com/abc', 'curta', repeat('a', 22), '{1}') ->> 'reason',
  'invalid_keys', 'chave inválida');
select pg_temp.eq(pg_temp.sub(2, '{}') ->> 'reason', 'invalid_lines', 'sem linhas');
select pg_temp.eq(pg_temp.sub(2, '{99}') ->> 'reason', 'invalid_lines', 'linha inexistente');
select pg_temp.eq(pg_temp.sub(2, null) ->> 'reason', 'invalid_lines', 'linhas nulas');
select pg_temp.eq(push_subscribe('https://wns2-bl2p.notify.windows.com/w/?token=x', repeat('B', 87), repeat('a', 22), '{2}') ->> 'ok',
  'true', 'Windows aceito');
select pg_temp.eq(push_subscribe('https://updates.push.services.mozilla.com/wpush/v2/x', repeat('B', 87), repeat('a', 22), '{2}') ->> 'ok',
  'true', 'Firefox aceito');

-- Limite por rede: 20 por hora.
select set_config('request.headers', '{"x-forwarded-for": "203.0.113.7"}', true);
select pg_temp.sub(100 + n, '{1}') from generate_series(1, 20) n;
select pg_temp.eq(pg_temp.sub(200, '{1}') ->> 'reason', 'too_many_from_network', '21ª da mesma rede');
select pg_temp.eq((select count(*) from push_subscribe_log where ip_hash ~ '^[0-9a-f]{64}$'), 20::bigint, 'rede só como hash');
update push_subscribe_log set created_at = now() - interval '2 hours';
select pg_temp.eq(pg_temp.sub(200, '{1}') ->> 'ok', 'true', 'depois de 1 h libera');
select pg_temp.eq((select count(*) from push_subscribe_log), 1::bigint, 'registros velhos apagados');
select set_config('request.headers', '', true);

-- Cancelar.
select pg_temp.eq(push_unsubscribe('https://fcm.googleapis.com/fcm/send/teste-200') ->> 'removed', '1', 'cancelada');
select pg_temp.eq(push_unsubscribe('https://fcm.googleapis.com/fcm/send/teste-200') ->> 'removed', '0', 'cancelar de novo não faz nada');

-- Regras de aviso. Inscrições: A segue 1 e 3; B segue só 3.
delete from push_subscriptions;
select pg_temp.sub(1, '{1,3}');
select pg_temp.sub(2, '{3}');
update line_status_periods set ended_at = started_at, end_reason = 'gap' where ended_at is null and line_id in (1, 3, 11);
select pg_temp.set_status(1::smallint, 'normal');
select pg_temp.set_status(3::smallint, 'normal');

select pg_temp.eq(jsonb_array_length(push_due_alerts()), 0, 'primeira leitura só registra');
select pg_temp.eq((select count(*) from push_line_state where line_id in (1, 3)), 2::bigint, 'estado registrado');
select pg_temp.eq((select count(*) from push_line_state where line_id = 11), 0::bigint, 'linha sem leitura fica de fora');

select pg_temp.set_status(3::smallint, 'reduced_speed', 'Falha de equipamento entre Sé e Brás.');
create temp table a1 as select push_due_alerts() as v;
select pg_temp.eq(jsonb_array_length((select v from a1)), 1, 'falha na linha 3 gera um aviso');
select pg_temp.eq((select v -> 0 ->> 'line_id' from a1), '3', 'aviso da linha 3');
select pg_temp.eq((select v -> 0 ->> 'previous_status' from a1), 'normal', 'situação anterior');
select pg_temp.eq((select v -> 0 ->> 'detail' from a1), 'Falha de equipamento entre Sé e Brás.', 'detalhe da fonte');
select pg_temp.eq((select jsonb_array_length(v -> 0 -> 'subscriptions') from a1), 2, 'vai para os dois aparelhos');
select pg_temp.eq(jsonb_array_length(push_due_alerts()), 0, 'mesma situação não repete');

-- Muda de novo dentro de 10 min: espera e depois manda a mais recente.
select pg_temp.set_status(3::smallint, 'paralyzed');
select pg_temp.eq(jsonb_array_length(push_due_alerts()), 0, 'dentro de 10 min não avisa');
update push_line_state set notified_at = now() - interval '11 minutes' where line_id = 3;
create temp table a2 as select push_due_alerts() as v;
select pg_temp.eq((select v -> 0 ->> 'status' from a2), 'paralyzed', 'depois de 10 min leva a situação atual');
select pg_temp.eq((select v -> 0 ->> 'previous_status' from a2), 'reduced_speed', 'anterior é a última avisada');

-- Volta ao normal: avisa (fim da falha).
update push_line_state set notified_at = now() - interval '11 minutes' where line_id = 3;
select pg_temp.set_status(3::smallint, 'normal');
create temp table a3 as select push_due_alerts() as v;
select pg_temp.eq((select (v -> 0 ->> 'is_disruption')::boolean from a3), false, 'aviso de normalização');
select pg_temp.eq((select v -> 0 ->> 'previous_label' from a3), 'Paralisada', 'rótulo da situação anterior');

-- Falha que some antes do aviso: nada a dizer.
update push_line_state set notified_at = now() where line_id = 3;
select pg_temp.set_status(3::smallint, 'partial');
select pg_temp.eq(jsonb_array_length(push_due_alerts()), 0, 'em espera');
select pg_temp.set_status(3::smallint, 'normal');
update push_line_state set notified_at = now() - interval '11 minutes' where line_id = 3;
select pg_temp.eq(jsonb_array_length(push_due_alerts()), 0, 'voltou ao que foi avisado: sem aviso');

-- Sem falha ↔ sem falha (normal → encerrada): só registra.
select pg_temp.set_status(1::smallint, 'closed');
select pg_temp.eq(jsonb_array_length(push_due_alerts()), 0, 'encerramento não avisa');
select pg_temp.eq((select status from push_line_state where line_id = 1), 'closed'::line_status, 'mas registra');

-- Leitura velha (coletor parado) não avisa.
update push_line_state set notified_at = null where line_id = 1;
select pg_temp.set_status(1::smallint, 'paralyzed');
update line_status_periods set started_at = now() - interval '1 hour', last_seen_at = now() - interval '30 minutes'
  where line_id = 1 and ended_at is null;
select pg_temp.eq(jsonb_array_length(push_due_alerts()), 0, 'leitura velha não avisa');

-- Relatório do envio.
create temp table ids as select id, endpoint from push_subscriptions;
select push_report(array[(select id from ids where endpoint like '%teste-1')], null, array[(select id from ids where endpoint like '%teste-2')]);
select pg_temp.eq((select failures from push_subscriptions where endpoint like '%teste-2'), 1::smallint, 'falha contada');
update push_subscriptions set failures = 4 where endpoint like '%teste-2';
select push_report(null, null, array[(select id from ids where endpoint like '%teste-2')]);
select pg_temp.eq((select count(*) from push_subscriptions where endpoint like '%teste-2'), 0::bigint, '5ª falha remove');
select pg_temp.eq((push_report(null, array[(select id from ids where endpoint like '%teste-1')], null) ->> 'removed')::int, 1, 'inexistente (410) remove');

-- Chaves VAPID com o Vault simulado.
create schema if not exists vault;
create table vault.decrypted_secrets (name text, decrypted_secret text);
create function vault.create_secret(s text, n text, d text) returns uuid language sql as $$
  insert into vault.decrypted_secrets values (n, s); select gen_random_uuid();
$$;
select pg_temp.eq(push_vapid_keys(), null::jsonb, 'sem chaves ainda');
select pg_temp.eq(push_vapid_public_key(), null::text, 'sem chave pública ainda');
select pg_temp.eq(push_vapid_store(repeat('P', 87), repeat('k', 43)) ->> 'public', repeat('P', 87), 'chaves guardadas');
select pg_temp.eq(push_vapid_store(repeat('Q', 87), repeat('m', 43)) ->> 'public', repeat('P', 87), 'segunda geração não troca');
select pg_temp.eq(push_vapid_public_key(), repeat('P', 87), 'pública legível');
do $$
begin
  perform push_vapid_store('x', 'y');
  raise exception 'FALHOU: formato inválido aceito';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

-- Acesso.
select pg_temp.eq(has_table_privilege('anon', 'push_subscriptions', 'select'), false, 'anon não lê inscrições');
select pg_temp.eq(has_table_privilege('anon', 'push_subscriptions', 'insert'), false, 'anon não insere direto');
select pg_temp.eq(has_table_privilege('anon', 'push_line_state', 'select'), false, 'anon não lê estado');
select pg_temp.eq(has_function_privilege('anon', 'push_subscribe(text, text, text, smallint[])', 'execute'), true, 'anon se inscreve');
select pg_temp.eq(has_function_privilege('anon', 'push_unsubscribe(text)', 'execute'), true, 'anon cancela');
select pg_temp.eq(has_function_privilege('anon', 'push_vapid_public_key()', 'execute'), true, 'anon lê a chave pública');
select pg_temp.eq(has_function_privilege('anon', 'push_vapid_keys()', 'execute'), false, 'anon não lê a privada');
select pg_temp.eq(has_function_privilege('anon', 'push_vapid_store(text, text)', 'execute'), false, 'anon não grava chaves');
select pg_temp.eq(has_function_privilege('anon', 'push_due_alerts()', 'execute'), false, 'anon não dispara avisos');
select pg_temp.eq(has_function_privilege('anon', 'push_report(uuid[], uuid[], uuid[])', 'execute'), false, 'anon não mexe no relatório');
select pg_temp.eq(has_function_privilege('service_role', 'push_due_alerts()', 'execute'), true, 'coletor dispara');

rollback;
