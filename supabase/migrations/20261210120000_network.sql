-- =============================================================================
-- Rede: operadores e linhas.
--
-- `lines` é a base comum das duas vertentes:
--   * Live  → line_status_periods / line_incidents apontam para lines.id
--   * Route → stations, line_stations e connections (fase futura) também.
--
-- lines.id é o NÚMERO OFICIAL da linha (1 Azul, 4 Amarela, 15 Prata...).
-- A numeração é única em toda a rede metropolitana (Metrô, ViaQuatro,
-- ViaMobilidade e CPTM), então serve de chave estável sem tabela de-para.
-- =============================================================================

create type transport_mode as enum ('metro', 'monorail', 'commuter_rail');

create table operators (
  id         text primary key check (id ~ '^[a-z0-9-]+$'),
  name       text not null,
  created_at timestamptz not null default now()
);

comment on table operators is 'Quem opera cada linha (Metrô, ViaQuatro, ViaMobilidade...).';

create table lines (
  id              smallint primary key check (id > 0),
  name            text not null,
  color_hex       text not null check (color_hex ~ '^#[0-9a-f]{6}$'),
  operator_id     text references operators (id),
  mode            transport_mode,
  is_active       boolean not null default true,
  -- true quando a linha apareceu na fonte antes de ser cadastrada aqui
  -- (ex.: inauguração da Linha 6). Operador e modo ficam para completar à mão.
  auto_discovered boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (auto_discovered or (operator_id is not null and mode is not null))
);

comment on table lines is 'Linhas da rede. id = número oficial. Base para status (Live) e grafo (Route).';
comment on column lines.auto_discovered is 'Criada automaticamente pelo coletor; complete operator_id e mode.';

create index lines_operator_idx on lines (operator_id);

insert into operators (id, name) values
  ('metro',         'Metrô de São Paulo'),
  ('viaquatro',     'ViaQuatro'),
  ('viamobilidade', 'ViaMobilidade');

-- Cores como a fonte as publica.
insert into lines (id, name, color_hex, operator_id, mode) values
  (1,  'Azul',     '#171796', 'metro',         'metro'),
  (2,  'Verde',    '#007a5e', 'metro',         'metro'),
  (3,  'Vermelha', '#ed2e38', 'metro',         'metro'),
  (4,  'Amarela',  '#fcc540', 'viaquatro',     'metro'),
  (5,  'Lilás',    '#76509b', 'viamobilidade', 'metro'),
  (15, 'Prata',    '#8f8f8c', 'metro',         'monorail'),
  (17, 'Ouro',     '#d58405', 'metro',         'monorail');

-- updated_at automático, reaproveitável pelas tabelas futuras.
create function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger lines_set_updated_at
  before update on lines
  for each row execute function set_updated_at();
