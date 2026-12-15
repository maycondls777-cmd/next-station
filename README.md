# NextSampa

No ar em **https://www.nextsampa.online** (Vercel; o domínio sem `www` redireciona).

Produto da **NEXT MOOD BYTE**. Duas vertentes sobre o Metrô de São Paulo:

- **NextSampa Live**: situação das linhas em tempo real e o **histórico** de
  ocorrências: quanto tempo cada linha ficou em operação normal, linha do tempo
  das falhas, mapa de calor por dia e horário.
- **NextSampa Route**: origem e destino, melhor trajeto considerando a
  situação atual das linhas; se uma linha do trajeto estiver com problema,
  sugere um **Desvio**.

## O que existe hoje (fases 1 e 2)

O **coletor da vertente Live**, ligado desde a fase 1 para o histórico
começar a acumular cedo, e o **front Live** em `web/`: quadro das linhas com as
últimas 24 h, e uma página por linha com tempo em operação normal, linha do
tempo de 7 dias, ocorrências e mapa de calor por dia e horário. A página
inicial tem uma prévia do mapa da rede, e `/rede` traz o mapa esquemático
completo (Metrô + CPTM, linhas 1 a 13, 15 e 17): busca de estações e linhas,
filtros por linha, painel da estação com integrações e situação ao vivo,
zoom e navegação por teclado. Estações e traçados vêm do Wikidata; o mapa é
um diagrama, sem precisão geográfica. Mockup em `docs/rede-desktop-16x9.png`.

Em `/ocorrencias`, o **registro de ocorrências** dos últimos 30 dias, por dia:
cada falha com início, fim, duração, as atualizações que a operadora publicou
enquanto ela durou (lidas de `line_status_periods`) e como terminou
(normalizada ou encerrada pelo horário). A contagem por linha aparece também no
quadro da página inicial. O mesmo registro sai em RSS em `/ocorrencias/feed.xml`.

Também tem o **módulo de avaliação dos passageiros**: qualquer pessoa diz como
está a linha agora (lotação e circulação), e o site mostra o resumo dos últimos
30 minutos, separado da situação oficial e rotulado como não oficial. A escrita
passa só pela função `rate_line` (uma avaliação por aparelho e linha a cada 10
minutos, no máximo 6 por conexão); aparelho e IP ficam só como hash e são
apagados em 1 dia. O entorno das estações abre num mapa embutido no próprio site:
Google Maps quando `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` está configurada (veja
`web/.env.example`), OpenStreetMap quando não está ou se o Google falhar. O schema já foi desenhado
para a vertente Route.

| Peça | Onde |
| --- | --- |
| Leitura e interpretação da fonte | `supabase/functions/_shared/live/` |
| Edge Function chamada pelo cron a cada 2 min | `supabase/functions/collect-live-status/` |
| Schema, regra do histórico e consultas | `supabase/migrations/` |
| Rodada manual pelo Node | `scripts/collect.ts` |
| Testes (parser, coletor, banco) | `tests/` |
| Front Live (Next.js): quadro, linha e mapa da rede `/rede` | `web/` |

**Fontes**, lidas juntas a cada rodada:

- o quadro "Direto do Metrô" do site do Metrô
  (`metro.sp.gov.br/wp-content/themes/metrosp/direto-metro.php`), que traz as
  linhas 1, 2, 3, 15 e 17 e espelha a 4-Amarela (ViaQuatro) e a 5-Lilás
  (ViaMobilidade);
- a API pública de situação da Motiva, a mesma que o site
  `trilhos.motiva.com.br` usa, para a 8-Diamante e a 9-Esmeralda
  (ViaMobilidade 8 e 9). A ideia de usar o site da concessionária veio do
  [metro-sp-api](https://github.com/ale-jr/metro-sp-api) (MIT);
- o JSON público do site da [TIC Trens](https://www.tictrens.com.br/)
  (`/helper/line-statuses` e `/helper/owner-line-statuses`), para a 6-Laranja,
  a 7-Rubi, a 10-Turquesa, a 11-Coral, a 12-Safira e a 13-Jade, sempre com
  "Fonte: TIC Trens" e link no site. A permissão de uso foi pedida à TIC Trens
  (ver [docs/PLANO.md](docs/PLANO.md)).
Respostas reais de todas estão em `tests/fixtures/`.

Estações e traçados (208 posições em 14 linhas, 180 estações) vêm do
[Wikidata](https://www.wikidata.org/) (CC0), por
`npm run import:stations -- --source wikidata`. O importador também lê o
OpenStreetMap (`npm run import:stations`; © colaboradores do
[OpenStreetMap](https://www.openstreetmap.org/copyright), licença ODbL).

**Rotas e API (fase A):** planejador com até 3 opções considerando a situação
ao vivo (linha paralisada sai do cálculo, ocorrência é sinalizada), rotas
salvas no aparelho, mapa esquemático ou geográfico com o trajeto em destaque,
páginas `/rotas`, `/ocorrencias` e `/estacoes`, API pública em `/api/v1`
(especificação em `/api/v1/openapi.json`) e app instalável (PWA). Tempos de
trajeto são estimativas. O plano completo e o que falta ligar estão em
[docs/PLANO.md](docs/PLANO.md).

Leia também: [ARCHITECTURE.md](ARCHITECTURE.md) · [DATABASE.md](DATABASE.md) ·
[ROADMAP.md](ROADMAP.md) · [docs/PLANO.md](docs/PLANO.md).

## Rodar localmente

Requer Node 22.18+ (roda TypeScript direto, sem build).

```bash
npm install
```

```bash
npm run collect:dry
```

Lê o site agora e imprime a tabela que seria gravada, sem tocar em banco.
Para interpretar um HTML salvo: `npm run collect:dry -- --file tests/fixtures/direto-metro-2026-12-10-normal.html`.

```bash
npm run check
```

Typecheck e testes unitários.

```bash
DATABASE_URL=postgres://postgres@localhost:5432/postgres npm run test:db
```

Aplica todas as migrations num banco descartável (`next_station_test`) e roda o
cenário de `tests/db/`. Funciona com Postgres puro: as roles do Supabase são
criadas pelo script e o agendamento (pg_cron) é pulado.

### Front Live

```bash
cd web && npm install && cp .env.example .env.local
```

```bash
npm run dev
```

Abre em `http://localhost:3000` lendo o banco de produção só com a chave
publicável (leitura pública por RLS). Os dados ficam em cache de 1 min no
quadro e de até 10 min no mapa de calor. O cadastro da rede fica em cache de algumas horas.

> Atrás de proxy corporativo, o `fetch` do Node só usa `HTTPS_PROXY` com
> `NODE_USE_ENV_PROXY=1`.

## Colocar no ar (Supabase)

1. Crie um projeto no Supabase, de preferência na região **São Paulo**
   (`sa-east-1`), perto da fonte.
2. Vincule e aplique o schema:

   ```bash
   npx supabase link --project-ref <ref>
   ```

   ```bash
   npx supabase db push
   ```

3. Publique a função:

   ```bash
   npx supabase functions deploy collect-live-status
   ```

4. No SQL Editor, guarde no Vault a URL do projeto e gere o segredo do
   coletor (o valor nasce no banco e não precisa ser copiado para lugar nenhum):

   ```sql
   select vault.create_secret('https://<ref>.supabase.co', 'next_station_project_url');
   select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'next_station_collector_secret');
   ```

   O cron assina cada chamada com esse segredo e a função o confere no próprio
   Vault (`collector_secret_matches`). Não há variável de ambiente para
   configurar.

5. Em até 2 minutos, confira:

   ```sql
   select * from collector_runs order by id desc limit 5;
   select * from line_status_current;
   ```

O pg_cron é agendado pela migration `*_schedule_collector.sql`. Até o passo 4,
as chamadas do cron falham sem efeito (a URL ainda não existe no Vault).

## Stack

Supabase (Postgres, Edge Functions em Deno, pg_cron, pg_net, Vault),
TypeScript sem dependências em runtime, Vitest. Front em Next.js 16 (Cache
Components) com Tailwind 4, sem biblioteca de gráficos: linha do tempo e mapa
de calor são HTML e CSS.
