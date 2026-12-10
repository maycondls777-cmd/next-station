-- =============================================================================
-- Linhas 8-Diamante e 9-Esmeralda (ViaMobilidade 8 e 9, trens metropolitanos).
--
-- Vêm da segunda fonte do coletor, a API pública de situação da Motiva
-- (sources/motiva.ts). Cores como a fonte as publica.
-- Idempotente: se o coletor já as tiver cadastrado sozinho (auto_discovered),
-- completa operador e modo.
-- =============================================================================

insert into lines (id, name, color_hex, operator_id, mode) values
  (8, 'Diamante',  '#afa690', 'viamobilidade', 'commuter_rail'),
  (9, 'Esmeralda', '#34aea4', 'viamobilidade', 'commuter_rail')
on conflict (id) do update
set name            = excluded.name,
    color_hex       = excluded.color_hex,
    operator_id     = excluded.operator_id,
    mode            = excluded.mode,
    auto_discovered = false;
