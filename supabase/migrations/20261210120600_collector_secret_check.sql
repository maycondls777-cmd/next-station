-- =============================================================================
-- A Edge Function confere o segredo do coletor direto no Vault.
--
-- Assim o segredo existe num lugar só (vault: next_station_collector_secret),
-- lido pelo cron para assinar a chamada e por esta função para conferi-la.
-- Não há cópia em variável de ambiente para manter sincronizada à mão.
-- =============================================================================

-- plpgsql: o corpo só é resolvido na execução, então a migration também roda
-- num Postgres puro sem o schema vault (testes).
create function collector_secret_matches(p_secret text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_expected text;
begin
  if p_secret is null or length(p_secret) < 32 then
    return false;
  end if;
  select decrypted_secret into v_expected
  from vault.decrypted_secrets
  where name = 'next_station_collector_secret';
  return v_expected is not null and v_expected = p_secret;
end;
$$;

comment on function collector_secret_matches(text) is
  'Confere o cabeçalho x-collector-secret contra o Vault. Só service_role.';

revoke all on function collector_secret_matches(text) from public, anon, authenticated;
grant execute on function collector_secret_matches(text) to service_role;
