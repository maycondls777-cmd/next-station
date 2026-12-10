-- =============================================================================
-- Leitura parcial não fecha as linhas da fonte que falhou.
--
-- Antes, quando o site do Metrô demorava numa rodada (acontece com
-- frequência), as linhas dele eram fechadas como 'line_missing': a situação
-- atual ficava vazia por 2 minutos e o histórico ganhava um buraco a cada
-- tropeço. Agora só uma leitura completa (sem erro de fonte) fecha linha
-- ausente; o resto continua coberto pela regra do buraco de 10 minutos.
-- =============================================================================

create or replace function ingest_snapshot(p_snapshot jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- Sem leitura por mais que isso, o período é fechado como 'gap'. Com o
  -- cron a cada 2 min, equivale a 4 rodadas perdidas seguidas.
  c_gap constant interval := interval '10 minutes';

  v_observed      timestamptz;
  v_ok            boolean;
  v_error         text;
  v_latest        timestamptz;
  v_run_id        bigint;
  v_changes       integer := 0;
  v_seen          smallint[] := '{}';

  v_line          jsonb;
  v_line_id       smallint;
  v_status        line_status;
  v_status_text   text;
  v_detail_title  text;
  v_detail_text   text;
  v_indicator     text;
  v_color         text;
  v_source_at     timestamptz;
  v_is_disruption boolean;
  v_severity      smallint;

  v_open          line_status_periods%rowtype;
  v_has_open      boolean;
  v_boundary      timestamptz;
begin
  -- Uma ingestão por vez: duas rodadas simultâneas poderiam abrir dois
  -- períodos para a mesma linha.
  perform pg_advisory_xact_lock(hashtext('next_station.ingest_snapshot'));

  v_observed := (p_snapshot ->> 'observed_at')::timestamptz;
  if v_observed is null then
    raise exception 'observed_at é obrigatório';
  end if;
  v_ok := coalesce((p_snapshot ->> 'ok')::boolean, false);
  v_error := p_snapshot ->> 'error';

  -- Leituras fora de ordem ou repetidas bagunçariam os períodos: registra e ignora.
  if v_ok then
    select max(observed_at) into v_latest from collector_runs where ok;
    if v_latest is not null and v_observed <= v_latest then
      v_ok := false;
      v_error := format('leitura fora de ordem: %s não é posterior a %s', v_observed, v_latest);
    elsif v_observed > now() + interval '5 minutes' then
      v_ok := false;
      v_error := format('leitura no futuro: %s', v_observed);
    elsif jsonb_typeof(p_snapshot -> 'lines') is distinct from 'array'
       or jsonb_array_length(p_snapshot -> 'lines') = 0 then
      v_ok := false;
      v_error := 'leitura sem linhas';
    end if;
  end if;

  insert into collector_runs (source, observed_at, ok, http_status, duration_ms, source_updated_at, error)
  values (
    coalesce(p_snapshot ->> 'source', 'unknown'),
    v_observed,
    v_ok,
    (p_snapshot ->> 'http_status')::smallint,
    (p_snapshot ->> 'duration_ms')::integer,
    (p_snapshot ->> 'source_updated_at')::timestamptz,
    v_error
  )
  returning id into v_run_id;

  if not v_ok then
    return jsonb_build_object('run_id', v_run_id, 'ok', false, 'lines_seen', 0, 'changes', 0, 'error', v_error);
  end if;

  for v_line in select value from jsonb_array_elements(p_snapshot -> 'lines') loop
    v_line_id := (v_line ->> 'line_id')::smallint;
    if v_line_id is null or v_line_id <= 0 then
      raise exception 'line_id inválido: %', v_line;
    end if;

    -- Situação fora do enum vira 'unknown' em vez de derrubar a rodada.
    v_status := case
      when (v_line ->> 'status') = any (enum_range(null::line_status)::text[])
        then (v_line ->> 'status')::line_status
      else 'unknown'
    end;
    v_status_text  := coalesce(nullif(v_line ->> 'status_text', ''), '(sem texto)');
    v_detail_title := nullif(v_line ->> 'detail_title', '');
    v_detail_text  := nullif(v_line ->> 'detail_text', '');
    v_indicator    := nullif(v_line ->> 'indicator_hex', '');
    v_source_at    := (v_line ->> 'source_updated_at')::timestamptz;
    v_seen := v_seen || v_line_id;

    -- Linha nova na fonte (ex.: inauguração): cadastra e marca para revisão.
    v_color := lower(v_line ->> 'color_hex');
    insert into lines (id, name, color_hex, auto_discovered)
    values (
      v_line_id,
      coalesce(nullif(v_line ->> 'name', ''), 'Linha ' || v_line_id),
      case when v_color ~ '^#[0-9a-f]{6}$' then v_color else '#888888' end,
      true
    )
    on conflict (id) do nothing;

    select is_disruption, severity into v_is_disruption, v_severity
    from status_catalog where status = v_status;

    select * into v_open
    from line_status_periods
    where line_id = v_line_id and ended_at is null
    for update;
    v_has_open := found;

    -- Buraco de coleta: fecha o período na última leitura. O intervalo sem
    -- observação fica fora de qualquer período.
    if v_has_open and v_observed - v_open.last_seen_at > c_gap then
      update line_status_periods
      set ended_at = last_seen_at, end_reason = 'gap'
      where id = v_open.id;
      v_has_open := false;
    end if;

    -- Mesmo estado: só estende. O "atualizado em" da fonte fica de fora da
    -- comparação porque, nas linhas do Metrô, ele muda a cada minuto.
    if v_has_open
       and v_open.status = v_status
       and v_open.status_text = v_status_text
       and v_open.detail_title is not distinct from v_detail_title
       and v_open.detail_text is not distinct from v_detail_text then
      update line_status_periods
      set last_seen_at = v_observed, observations = observations + 1
      where id = v_open.id;

      if v_is_disruption then
        update line_incidents
        set last_seen_at = v_observed
        where line_id = v_line_id and ended_at is null;
      end if;
      continue;
    end if;

    -- Estado novo. A fronteira entre os períodos é o "atualizado em" da
    -- fonte, se ele cair entre a leitura anterior e esta (mais preciso);
    -- senão, o momento desta leitura.
    if v_has_open then
      v_boundary := case
        when v_source_at > v_open.last_seen_at and v_source_at <= v_observed then v_source_at
        else v_observed
      end;
      update line_status_periods
      set ended_at = v_boundary, end_reason = 'changed'
      where id = v_open.id;
    else
      v_boundary := v_observed;
    end if;

    insert into line_status_periods (
      line_id, status, status_text, detail_title, detail_text, indicator_hex,
      started_at, last_seen_at, source_updated_at, opened_by_run
    ) values (
      v_line_id, v_status, v_status_text, v_detail_title, v_detail_text, v_indicator,
      v_boundary, v_observed, v_source_at, v_run_id
    );
    v_changes := v_changes + 1;

    -- Ocorrências.
    if v_is_disruption then
      update line_incidents
      set last_seen_at     = v_observed,
          periods          = periods + 1,
          last_detail_text = coalesce(v_detail_text, v_status_text),
          worst_status     = case when v_severity > worst_severity then v_status else worst_status end,
          worst_severity   = greatest(worst_severity, v_severity)
      where line_id = v_line_id and ended_at is null;

      if not found then
        insert into line_incidents (
          line_id, started_at, last_seen_at, worst_status, worst_severity,
          first_status_text, first_detail_text, last_detail_text
        ) values (
          v_line_id, v_boundary, v_observed, v_status, v_severity,
          v_status_text, v_detail_text, coalesce(v_detail_text, v_status_text)
        );
      end if;
    else
      update line_incidents
      set ended_at = greatest(v_boundary, last_seen_at)
      where line_id = v_line_id and ended_at is null;
    end if;
  end loop;

  -- Linha que estava aberta e sumiu da fonte: fecha na última leitura. Só
  -- numa leitura completa: se alguma fonte não respondeu (v_error), as
  -- linhas dela simplesmente não foram lidas nesta rodada. Elas seguem
  -- abertas; se a fonte ficar fora mais de 10 min, a regra do buraco fecha o
  -- período na volta e a consulta ao vivo já as mostra como sem leitura.
  if v_error is null then
    update line_status_periods
    set ended_at = last_seen_at, end_reason = 'line_missing'
    where ended_at is null and line_id <> all (v_seen);
  end if;

  update collector_runs
  set lines_seen = cardinality(v_seen), changes = v_changes
  where id = v_run_id;

  return jsonb_build_object(
    'run_id', v_run_id,
    'ok', true,
    'lines_seen', cardinality(v_seen),
    'changes', v_changes
  );
end;
$$;

-- Mesmas permissões de antes (create or replace mantém, mas fica explícito).
revoke all on function ingest_snapshot(jsonb) from public, anon, authenticated;
grant execute on function ingest_snapshot(jsonb) to service_role;
