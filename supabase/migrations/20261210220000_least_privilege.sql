-- =============================================================================
-- Menor privilégio para anon e authenticated (auditoria de segurança).
--
-- O Supabase concede por padrão ALL em tabelas, sequências e funções novas do
-- schema public a anon e authenticated. Até aqui, quem barrava a escrita era
-- só a RLS (sem política de escrita) — e TRUNCATE nem passa pela RLS. Agora
-- os papéis públicos ficam só com SELECT onde há leitura pública, e toda
-- escrita continua passando pelas funções SECURITY DEFINER (ingest_snapshot
-- para o coletor, rate_line para as avaliações).
-- =============================================================================

do $$
declare
  r record;
begin
  for r in
    select c.oid::regclass as obj
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
  loop
    execute format('revoke insert, update, delete, truncate, references, trigger on %s from anon, authenticated', r.obj);
  end loop;
end $$;

revoke all on all sequences in schema public from anon, authenticated;

-- Objetos criados daqui em diante (pelas migrations, como postgres) nascem
-- sem nada para os papéis públicos: cada migration concede o que precisa.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- Função de gatilho: search_path fixo e fora da API.
alter function set_updated_at() set search_path = public, pg_temp;
revoke all on function set_updated_at() from public, anon, authenticated;
