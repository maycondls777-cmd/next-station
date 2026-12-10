-- Linha 6-Laranja (inaugurada em 02/07/2026, segundo o Wikidata): operada pela
-- concessionária Linha Uni.
insert into operators (id, name) values ('linhauni', 'Linha Uni')
on conflict (id) do nothing;
