-- collector_secret_matches confere o segredo contra o Vault. Num Postgres
-- puro não existe o schema vault: simula a view com o mesmo formato.
begin;

create schema if not exists vault;
create table vault.decrypted_secrets (name text, decrypted_secret text);
insert into vault.decrypted_secrets values ('next_station_collector_secret', repeat('a', 64));

create function pg_temp.eq(actual anyelement, expected anyelement, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FALHOU: % — esperado %, obtido %', label, expected, actual;
  end if;
end $$;

select pg_temp.eq(collector_secret_matches(repeat('a', 64)), true, 'segredo certo');
select pg_temp.eq(collector_secret_matches(repeat('b', 64)), false, 'segredo errado');
select pg_temp.eq(collector_secret_matches(''), false, 'vazio');
select pg_temp.eq(collector_secret_matches(null), false, 'nulo');

delete from vault.decrypted_secrets;
select pg_temp.eq(collector_secret_matches(repeat('a', 64)), false, 'sem segredo no Vault, ninguém passa');

set local role anon;
do $$
begin
  perform collector_secret_matches('x');
  raise exception 'FALHOU: anon conseguiu chamar collector_secret_matches';
exception when insufficient_privilege then null;
end $$;
reset role;

rollback;
