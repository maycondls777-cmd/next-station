-- Cenário completo do histórico: estados, ocorrências, buracos de coleta,
-- leituras fora de ordem, linhas novas e consultas. Roda numa transação
-- desfeita no fim.
begin;

-- ---------------------------------------------------------------------------
-- Ajudantes
-- ---------------------------------------------------------------------------
create function pg_temp.eq(actual anyelement, expected anyelement, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FALHOU: % — esperado %, obtido %', label, expected, actual;
  end if;
end $$;

-- T0 fixo uma hora atrás: a última rodada do cenário cai dentro da janela
-- de "dado fresco" (10 min) da view line_status_current.
create table pg_temp.clock as select date_trunc('minute', now()) - interval '60 minutes' as t0;

create function pg_temp.at(minutes int) returns timestamptz
language sql as $$ select t0 + make_interval(mins => minutes) from pg_temp.clock $$;

-- Linha no formato que collect.ts envia.
create function pg_temp.line(id int, status text, status_text text,
                             detail text default null, src timestamptz default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'line_id', id, 'name', 'L' || id, 'color_hex', '#123456',
    'status', status, 'status_text', status_text,
    'detail_title', 'Metrô', 'detail_text', detail,
    'indicator_hex', '#00e000', 'source_updated_at', src)
$$;

-- Todas as linhas normais, exceto as passadas em `overrides`.
create function pg_temp.snap(minutes int, overrides jsonb default '[]')
returns jsonb language sql as $$
  select jsonb_build_object(
    'source', 'test', 'observed_at', pg_temp.at(minutes), 'ok', true,
    'http_status', 200, 'duration_ms', 120,
    'lines', (
      select jsonb_agg(coalesce(o.value, pg_temp.line(l.id, 'normal', 'Operação Normal')) order by l.id)
      from lines l
      left join jsonb_array_elements(overrides) o on (o.value ->> 'line_id')::int = l.id
      -- linhas que as fontes publicam (a CPTM está cadastrada, mas sem fonte)
      where l.id in (1, 2, 3, 4, 5, 8, 9, 15, 17)
    ) || coalesce((
      select jsonb_agg(o.value) from jsonb_array_elements(overrides) o
      where (o.value ->> 'line_id')::int not in (1, 2, 3, 4, 5, 8, 9, 15, 17)
    ), '[]'))
$$;

create function pg_temp.ingest(snapshot jsonb) returns jsonb
language sql as $$ select ingest_snapshot(snapshot) $$;

create function pg_temp.open_status(line int) returns line_status
language sql as $$ select status from line_status_periods where line_id = line and ended_at is null $$;

-- ---------------------------------------------------------------------------
-- 1. Primeira leitura: um período aberto por linha, nenhuma ocorrência.
-- ---------------------------------------------------------------------------
select pg_temp.eq((pg_temp.ingest(pg_temp.snap(0)) ->> 'changes')::int, 9, 'primeira leitura abre 9 períodos (7 do Metrô + 8 e 9)');
select pg_temp.eq((select count(*) from line_status_periods where ended_at is null)::int, 9, '9 períodos abertos');
select pg_temp.eq((select count(*) from line_incidents)::int, 0, 'nenhuma ocorrência');

-- 2. Mesma situação: só estende.
select pg_temp.eq((pg_temp.ingest(pg_temp.snap(2)) ->> 'changes')::int, 0, 'nada mudou');
select pg_temp.eq((select observations from line_status_periods where line_id = 3 and ended_at is null), 2, 'duas observações');
select pg_temp.eq((select last_seen_at from line_status_periods where line_id = 3 and ended_at is null), pg_temp.at(2), 'last_seen avança');

-- 3. Linha 3 com velocidade reduzida. A fonte diz que mudou em +3, entre
--    as leituras de +2 e +4: a fronteira usa o horário da fonte.
select pg_temp.ingest(pg_temp.snap(4, jsonb_build_array(
  pg_temp.line(3, 'reduced_speed', 'Velocidade Reduzida', 'Falha de trem na Sé', pg_temp.at(3)))));
select pg_temp.eq(pg_temp.open_status(3), 'reduced_speed'::line_status, 'linha 3 reduzida');
select pg_temp.eq((select ended_at from line_status_periods where line_id = 3 and status = 'normal'), pg_temp.at(3), 'normal fecha em +3 (horário da fonte)');
select pg_temp.eq((select end_reason from line_status_periods where line_id = 3 and status = 'normal'), 'changed', 'fechado por mudança');
select pg_temp.eq((select started_at from line_incidents where line_id = 3), pg_temp.at(3), 'ocorrência começa em +3');

-- 3b. "atualizado em" fora da janela (antes da leitura anterior): ignora e usa a leitura.
--     (linha 2 muda em +4 mas a fonte diz +1)
select pg_temp.ingest(pg_temp.snap(6, jsonb_build_array(
  pg_temp.line(3, 'paralyzed', 'Paralisada', 'Circulação interrompida'),
  pg_temp.line(2, 'special', 'Operação Diferenciada', null, pg_temp.at(1)))));
select pg_temp.eq((select started_at from line_status_periods where line_id = 2 and ended_at is null), pg_temp.at(6), 'fronteira cai na leitura quando a fonte é antiga');

-- 4. Piora: a ocorrência da linha 3 continua, com pior situação = paralisada.
select pg_temp.eq((select worst_status from line_incidents where line_id = 3), 'paralyzed'::line_status, 'pior situação paralisada');
select pg_temp.eq((select periods from line_incidents where line_id = 3), 2, 'ocorrência com 2 períodos');
select pg_temp.eq((select last_detail_text from line_incidents where line_id = 3), 'Circulação interrompida', 'último detalhe');
select pg_temp.eq((select count(*) from line_incidents where line_id = 2)::int, 0, 'operação diferenciada não é falha');

-- 5. Volta ao normal em +8: ocorrência encerrada.
select pg_temp.ingest(pg_temp.snap(8));
select pg_temp.eq((select ended_at from line_incidents where line_id = 3), pg_temp.at(8), 'ocorrência termina em +8');
select pg_temp.eq((select count(*) from line_incidents where ended_at is null)::int, 0, 'nenhuma ocorrência aberta');

-- 6. Leitura fora de ordem: registrada como falha, histórico intacto.
select pg_temp.eq((pg_temp.ingest(pg_temp.snap(7)) ->> 'ok')::boolean, false, 'fora de ordem rejeitada');
select pg_temp.eq((select error like 'leitura fora de ordem%' from collector_runs order by id desc limit 1), true, 'erro registrado');
select pg_temp.eq((pg_temp.ingest(pg_temp.snap(8)) ->> 'ok')::boolean, false, 'leitura repetida rejeitada');

-- 7. Falha da fonte: registrada, nada muda.
select pg_temp.ingest(jsonb_build_object('source', 'test', 'observed_at', pg_temp.at(10), 'ok', false,
                                         'http_status', 503, 'error', 'HTTP 503'));
select pg_temp.eq((select count(*) from collector_runs where not ok)::int, 3, 'três rodadas com falha');
select pg_temp.eq((select last_seen_at from line_status_periods where line_id = 1 and ended_at is null), pg_temp.at(8), 'falha não estende períodos');

-- 8. Buraco de coleta: próxima leitura só em +30. Os períodos fecham em +8
--    (última leitura) e novos abrem em +30, mesmo sem mudança de situação.
select pg_temp.eq((pg_temp.ingest(pg_temp.snap(30)) ->> 'changes')::int, 9, 'após buraco, 9 períodos novos');
select pg_temp.eq((select count(*) from line_status_periods where end_reason = 'gap')::int, 9, '9 períodos fechados por buraco');
select pg_temp.eq((select ended_at from line_status_periods where line_id = 1 and end_reason = 'gap'), pg_temp.at(8), 'buraco fecha na última leitura');
select pg_temp.eq((select started_at from line_status_periods where line_id = 1 and ended_at is null), pg_temp.at(30), 'retoma em +30');

-- 9. Situação desconhecida e linha nova na fonte.
select pg_temp.ingest(pg_temp.snap(32, jsonb_build_array(
  pg_temp.line(15, 'banana', 'Operação Esquisita'),
  pg_temp.line(16, 'normal', 'Operação Normal'))));
select pg_temp.eq(pg_temp.open_status(15), 'unknown'::line_status, 'situação fora do enum vira unknown');
select pg_temp.eq((select status_text from line_status_periods where line_id = 15 and ended_at is null), 'Operação Esquisita', 'texto original preservado');
select pg_temp.eq((select auto_discovered from lines where id = 16), true, 'linha 16 cadastrada automaticamente');
select pg_temp.eq((select color_hex from lines where id = 16), '#123456', 'cor da fonte');

-- 10. Linha some da fonte: fecha na última leitura.
select pg_temp.ingest(pg_temp.snap(34, jsonb_build_array(pg_temp.line(15, 'banana', 'Operação Esquisita'))));
select pg_temp.eq((select end_reason from line_status_periods where line_id = 16), 'line_missing', 'linha 16 fechada por sumiço');
select pg_temp.eq((select ended_at from line_status_periods where line_id = 16), pg_temp.at(32), 'sumiço fecha na última leitura');

-- 10b. Leitura parcial (a API da Motiva caiu, o Metrô respondeu): a rodada é
--      ok, o erro fica registrado e as linhas 8 e 9 seguem abertas, com a
--      última situação lida; na volta da fonte o período só se estende.
select pg_temp.eq((pg_temp.ingest(
  (select s || jsonb_build_object(
     'error', 'motiva:ccrvm8e9: HTTP 502',
     'lines', (select jsonb_agg(l) from jsonb_array_elements(s -> 'lines') l where (l ->> 'line_id')::int not in (8, 9)))
   from pg_temp.snap(36) s)) ->> 'ok')::boolean, true, 'leitura parcial é ok');
select pg_temp.eq((select error from collector_runs order by id desc limit 1), 'motiva:ccrvm8e9: HTTP 502', 'erro da fonte que caiu fica registrado');
select pg_temp.eq((select count(*) from line_status_periods where line_id = 8 and ended_at is null)::int, 1, 'linha 8 segue aberta na leitura parcial');
select pg_temp.eq((select last_seen_at from line_status_periods where line_id = 8 and ended_at is null), pg_temp.at(34), 'linha 8 mantém a última leitura');
select pg_temp.eq((select count(*) from line_status_periods where line_id = 1 and ended_at is null)::int, 1, 'linha 1 segue aberta');
select pg_temp.ingest(pg_temp.snap(38));
select pg_temp.eq((select started_at from line_status_periods where line_id = 8 and ended_at is null), pg_temp.at(30), 'fonte volta: linha 8 segue no mesmo período, sem buraco');
select pg_temp.eq((select last_seen_at from line_status_periods where line_id = 8 and ended_at is null), pg_temp.at(38), 'linha 8 estendida até +38');

-- 11. Ocorrência em andamento para as consultas: linha 4 paralisada a partir de +56.
select pg_temp.ingest(pg_temp.snap(54));
select pg_temp.ingest(pg_temp.snap(56, jsonb_build_array(pg_temp.line(4, 'paralyzed', 'Paralisada', 'Falha de energia'))));

-- ---------------------------------------------------------------------------
-- Consultas
-- ---------------------------------------------------------------------------
-- line_status_current: contrato com o motor de rotas.
select pg_temp.eq((select route_usable from line_status_current where line_id = 4), false, 'linha paralisada não serve para rota');
select pg_temp.eq((select route_time_factor from line_status_current where line_id = 1), 1.00, 'linha normal fator 1');
select pg_temp.eq((select is_stale from line_status_current where line_id = 1), false, 'leitura fresca');
select pg_temp.eq((select incident_started_at from line_status_current where line_id = 4), pg_temp.at(56), 'ocorrência atual na view');
select pg_temp.eq((select count(*) from line_status_current where line_id = 16)::int, 1, 'linha descoberta aparece');
select pg_temp.eq((select is_stale from line_status_current where line_id = 16), true, 'linha sumida = dado velho');
select pg_temp.eq((select route_usable from line_status_current where line_id = 16), true, 'dado velho assume utilizável');

-- line_status_at: o passado.
select pg_temp.eq((select status from line_status_at(pg_temp.at(5)) where line_id = 3), 'reduced_speed'::line_status, 'linha 3 reduzida em +5');
select pg_temp.eq((select status from line_status_at(pg_temp.at(3)) where line_id = 3), 'reduced_speed'::line_status, 'fronteira pertence ao período novo');
select pg_temp.eq((select count(*) from line_status_at(pg_temp.at(20)))::int, 0, 'nada observado durante o buraco');

-- line_incident_timeline
select pg_temp.eq((select duration_seconds from line_incident_timeline where line_id = 3), 300, 'ocorrência da linha 3 durou 5 min');
select pg_temp.eq((select is_ongoing from line_incident_timeline where line_id = 4), true, 'linha 4 em andamento');

-- line_availability na janela [0, 8): linha 3 normal 3 min, reduzida 3, paralisada 2.
select pg_temp.eq((select normal_seconds from line_availability(pg_temp.at(0), pg_temp.at(8)) where line_id = 3), 180, 'normal 180s');
select pg_temp.eq((select disrupted_seconds from line_availability(pg_temp.at(0), pg_temp.at(8)) where line_id = 3), 300, 'falha 300s');
select pg_temp.eq((select normal_ratio from line_availability(pg_temp.at(0), pg_temp.at(8)) where line_id = 3), 0.3750, '37,5% normal');
select pg_temp.eq((select normal_ratio from line_availability(pg_temp.at(0), pg_temp.at(8)) where line_id = 1), 1.0000, 'linha 1 100% normal');
select pg_temp.eq((select incidents from line_availability(pg_temp.at(0), pg_temp.at(8)) where line_id = 3), 1, 'uma ocorrência');
-- Buracos fora da conta: em [0, 40) a linha 1 foi observada em [0, 8] e
-- [30, 38] (de 38 a 54 houve outro buraco) = 16 min, não 40.
select pg_temp.eq((select observed_seconds from line_availability(pg_temp.at(0), pg_temp.at(40)) where line_id = 1), 960, 'buraco não conta como observado');

-- Heatmap: soma de todas as células = tempo observado.
select pg_temp.eq(
  (select sum(observed_seconds)::int from line_status_heatmap(pg_temp.at(0), pg_temp.at(58), 3::smallint)),
  (select observed_seconds from line_availability(pg_temp.at(0), pg_temp.at(58)) where line_id = 3),
  'heatmap fecha com availability');
select pg_temp.eq(
  (select sum(disrupted_seconds)::int from line_status_heatmap(pg_temp.at(0), pg_temp.at(58))),
  300, 'falhas no heatmap: linha 3 (5 min); a linha 4 só tem uma leitura, 0 s confirmados');

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------
set local role anon;
select pg_temp.eq((select count(*) > 0 from line_status_current), true, 'anon lê a situação atual');
select pg_temp.eq((select count(*) > 0 from line_availability(now() - interval '1 day', now())), true, 'anon consulta disponibilidade');
do $$
begin
  perform ingest_snapshot('{}'::jsonb);
  raise exception 'FALHOU: anon conseguiu chamar ingest_snapshot';
exception when insufficient_privilege then null;
end $$;
do $$
begin
  insert into collector_runs (source, observed_at, ok) values ('x', now(), true);
  raise exception 'FALHOU: anon conseguiu gravar';
exception when insufficient_privilege then null;
end $$;
reset role;

rollback;
