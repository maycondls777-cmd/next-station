#!/usr/bin/env bash
# Aplica as migrations num banco Postgres descartável e roda tests/db/*.sql.
#
#   DATABASE_URL=postgres://postgres@localhost:5432/postgres npm run test:db
#
# O banco "next_station_test" é recriado a cada execução. Roles do Supabase
# (anon, authenticated, service_role) são criadas se não existirem, para que
# as migrations rodem num Postgres puro (CI, máquina local).
set -euo pipefail

ADMIN_URL="${DATABASE_URL:-postgres://postgres@localhost:5432/postgres}"
DB_NAME="next_station_test"
TEST_URL="$(echo "$ADMIN_URL" | sed -E "s#/[^/?]+(\?|$)#/${DB_NAME}\1#")"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

"${PSQL[@]}" "$ADMIN_URL" -c "set client_min_messages = warning" -c "drop database if exists ${DB_NAME} with (force)" -c "create database ${DB_NAME}"

"${PSQL[@]}" "$TEST_URL" <<'SQL'
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
-- Como no Supabase: objetos novos do public nascem com ALL para os papéis da API.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
SQL

for migration in "$ROOT"/supabase/migrations/*.sql; do
  echo "migration  $(basename "$migration")"
  "${PSQL[@]}" "$TEST_URL" -f "$migration"
done

status=0
for test in "$ROOT"/tests/db/*.sql; do
  if "${PSQL[@]}" "$TEST_URL" -o /dev/null -f "$test"; then
    echo "ok         $(basename "$test")"
  else
    echo "FALHOU     $(basename "$test")"
    status=1
  fi
done
exit $status
