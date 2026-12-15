# Plano full stack: Nextsampa.online

Documento vivo do plano pedido no "Prompt master". Diz o que já está no ar, o
que foi decidido e por quê, e **o que falta e depende de credenciais ou de
fontes que ainda não existem**. Nada aqui é mockup: cada item marcado como
feito funciona em produção e tem teste.

## Diagnóstico (10/12/2026)

- **Stack:** Next.js 16 (App Router, Cache Components) na Vercel + Supabase
  (Postgres com RLS, pg_cron, Edge Function do coletor).
- **Já existia:** coletor a cada 2 min (Metrô 1, 2, 3, 4, 5, 15, 17 e Motiva
  8, 9), histórico em períodos, ocorrências, disponibilidade, mapa de calor,
  mapa esquemático da rede (15 linhas, 185 estações), avaliações anônimas dos
  passageiros.
- **Riscos:** a CPTM (7, 10, 11, 12, 13) bloqueia leitura fora do navegador
  (403 anti-robô; não contornamos). "Trivia Trens" não está no cadastro e não
  foi verificada: não aparece no site até haver fonte. Não há tabela oficial
  de tempos entre estações: os tempos de rota são estimativas e o site diz
  isso.

### Decisão de arquitetura

O prompt sugere NestJS + Redis + BullMQ + PostGIS. **Mantivemos Next.js +
Supabase**, porque:

- o front, a API e o motor de rotas compartilham tipos e código TS puro, sem
  um segundo serviço para hospedar e monitorar;
- o coletor já roda no Supabase (Edge Function + pg_cron), que faz o papel da
  fila agendada; Redis só entraria se houver fila de push em volume;
- 185 estações e ~200 trechos cabem com folga em memória: o Dijkstra roda em
  milissegundos na própria função da Vercel, sem PostGIS. PostGIS entra se
  passarmos a ter geometria de trilhos ou busca por raio.

## Feito

### A1. Motor de rotas — `web/lib/routing.ts`

- Grafo com nós `estação@linha`: viagem entre vizinhas, baldeação na mesma
  estação (5 min) e caminhada entre estações diferentes
  (`station_connections`).
- Dijkstra com heap; preferências "mais rápida", "menos baldeações" e "evita
  linhas com ocorrência"; até 3 alternativas distintas.
- Situação ao vivo pelo contrato de `line_status_current`: `route_usable =
  false` tira a linha do grafo; `route_time_factor` multiplica o tempo;
  leitura velha conta como "sem informação" (usável, avisada no resultado).
- Tempo de viagem = distância real × 1,15 / velocidade comercial (metrô 33,
  trem 42, monotrilho 30 km/h). **Estimativa**, rotulada como tal.
- Única conexão a pé cadastrada: Consolação (2) ↔ Paulista (4), 300 s,
  marcada como estimativa. Outras só entram com fonte.

### A2. API pública — `/api/v1`

| Método | Caminho | O quê |
| --- | --- | --- |
| GET | `/lines` | linhas com situação atual (`status.available = false` sem fonte) |
| GET | `/lines/{id}` | linha + estações em ordem |
| GET | `/lines/{id}/stations` | estações da linha |
| GET | `/lines/{id}/status` | situação atual + períodos das últimas 24 h |
| GET | `/stations?q=&line=` | estações, busca sem acento |
| GET | `/stations/{id}` | estação, linhas e conexões a pé |
| GET | `/events/active` | ocorrências em andamento |
| GET | `/network/summary` | indicadores (linhas, estações, integrações, leitura) |
| POST | `/routes/search` | `{origin, destination, preference?}` → até 3 opções |
| GET | `/passenger-reports/summary` | avaliações dos últimos 30 min |
| GET | `/health` | saúde do coletor |
| GET | `/openapi.json` | especificação OpenAPI 3.1 |

Respostas `{ data, meta? }`; erros `{ error: { code, message, details? } }`
com 400/404/413/503. Entradas validadas (ids por regex, corpo até 2 kB),
erros do banco não vazam para o cliente. Cache no CDN de 30 s a 1 h conforme
o dado.

### A3. Front no formato do mockup

- Início: apresentação "São Paulo em movimento." com indicadores contados do
  cadastro, card da situação da rede, mapa no centro, coluna com **Planejar
  rota**, **Rotas salvas** e **Alertas da rede**; abaixo, status das linhas e
  **Panorama** (tempo sem falha em 24 h, por linha monitorada).
- Mapa: **Esquemático/Geográfico** (geográfico em escala, com régua), trajeto
  em destaque com marcadores A/B, "Definir como origem/destino" na estação.
- Páginas novas: `/rotas` (aceita `?origem=&destino=`), `/ocorrencias`,
  `/estacoes` (busca do cabeçalho cai aqui).
- Rotas salvas de quem não tem conta: `localStorage`, só ids de estação.

### A4. App instalável (PWA)

- `app/manifest.ts`, ícones 192/512 e maskable, atalhos (Rotas, Ocorrências,
  Mapa).
- `public/sw.js`: navegação sempre pela rede (situação velha não pode parecer
  atual), página `/offline` sem conexão, handlers de push.
- **Alertas por notificação (feito em 11/12/2026):** sino na página da linha e em
  cada rota salva; o coletor avisa quando a linha entra em falha, muda de falha ou
  normaliza (só linhas com fonte oficial). Chaves VAPID geradas no servidor e
  guardadas no Vault. Ver docs/SEGURANCA.md, seção 3.
- Botão "Instalar app" só aparece quando o navegador oferece instalar.
- Cabeçalhos de segurança (`nosniff`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy` sem câmera, microfone ou localização).

### A5. Horários, integrações e mapa de fundo

- `web/lib/operating-hours.ts`: horário publicado por linha (Metrô: linhas 1, 2, 3, 15, 17; Motiva: 4, 5, 8, 9), madrugada 24 h experimental das linhas 1–3, avisos datados e janelas de integração gratuita por estação, cada um com a página de origem e a data da conferência. Estado "aberta/fechada agora" calculado no navegador, no fuso de São Paulo. Testes: `tests/web/operating-hours.test.ts`.
- Exibido na página da linha, no cartão da estação (integração gratuita), nos cartões da home e nas páginas das linhas sem fonte ao vivo.
- Mapa de fundo: limites dos 60 municípios em volta da rede (IBGE, Malha Municipal), simplificados (~16 KB gzip), desenhados com baixa opacidade sob as linhas nos dois modos.

### A6. Relatos, "quando ir" e rotas offline

- Chamada na home ("Precisamos de você") e na página de cada linha sem fonte oficial (6, 7, 10, 11, 12, 13): o passageiro toca na linha e responde lotação e circulação, usando as avaliações anônimas já existentes (`rate_line`). Sempre marcado como relato, não informação oficial.
- "Quando ir" (`web/lib/travel-advice.ts`): barra do dia com fechado / tranquilo / moderado / pico / auge, a partir do horário publicado e do padrão típico de pico; recomendação para agora. Na home e no resultado do planejador (com as linhas do trajeto escolhido). Testes: `tests/web/travel-advice.test.ts`.
- Rotas salvas guardam uma cópia do trajeto (nomes, linhas, passos) no aparelho. O service worker guarda `/offline` e os arquivos estáticos do Next; sem internet, qualquer página cai em `/offline`, que lista essas rotas.

## Falta, e o que é preciso para ligar

Cada item abaixo tem o motivo de não estar no ar. Nenhum aparece no site como
se funcionasse.

| Item | Bloqueio | O que você precisa fazer |
| --- | --- | --- |
| **Contas de usuário** e rotas salvas no servidor | decisão de login | Ativar Supabase Auth (e-mail com link mágico ou Google) e configurar o provedor de e-mail. Depois: tabela `saved_routes` com RLS por `auth.uid()`; as rotas do `localStorage` migram no primeiro login. |
| **Alertas por e-mail** | provedor de e-mail | Conta num provedor (Resend, SES…) com chave em variável de ambiente. |
| **Mapa geográfico com ruas** | provedor de mapa base | Escolher um provedor de tiles (MapTiler, Stadia, Mapbox) e a chave. Hoje o modo geográfico mostra as posições reais em escala, sem ruas. |
| **Permissão da TIC Trens** | pedido enviado? | As linhas 6, 7, 10, 11, 12 e 13 vêm do JSON público do site da TIC Trens (`/helper/line-statuses` e `/helper/owner-line-statuses`; robots.txt permite), com "Fonte: TIC Trens" e link em cada linha. Os termos do site pedem permissão expressa para reproduzir conteúdo: decisão do dono do produto foi usar com crédito e pedir a permissão em paralelo (modelo em `docs/pedido-permissao-tic-trens.md`). Se negarem, remover as duas fontes de `DEFAULT_SOURCES` em `supabase/functions/_shared/live/collect.ts` e republicar a Edge Function. Alternativa: API do Direto dos Trens, que exige token (api@diretodostrens.com.br). |
| **Horário das linhas da CPTM** | não publicado | As páginas da CPTM consultadas em 10/12/2026 não trazem horário por linha; aparecem como "sem horário publicado" (`web/lib/operating-hours.ts`). |
| **Rios no mapa de fundo** | fonte instável | O Overpass (OSM) não respondeu desta rede; o fundo usa só os limites municipais do IBGE (`scripts/build-basemap.ts`). |
| **Trivia Trens** | sem verificação | Confirmar a operadora, a linha e uma fonte pública; aí entra no cadastro como as demais. |
| **Linhas em implantação/projeto** | sem cadastro | A API já tem `category`; hoje todas são `operation`. Cadastrar com fonte oficial (traçado e estações). |
| **Próximas intervenções** | sem fonte | Metrô e CPTM publicam obras de fim de semana em texto; precisa de fonte estruturada ou cadastro manual pelo painel admin. |
| **Tempos oficiais entre estações** | sem fonte | Substituir a estimativa quando houver tabela da operadora. |
| **Painel admin** | depende de Auth | Rota protegida por papel (`app_metadata.role = admin`) para conexões a pé, intervenções e moderação das avaliações. |
| **Tempo real por SSE** | opcional | Hoje o front revalida a cada 60 s e o coletor lê a cada 2 min; SSE só reduziria a espera de quem está com a página aberta. |

## LGPD e segurança

- Sem localização do usuário: o mapa não pede GPS (`Permissions-Policy:
  geolocation=()`).
- Rotas salvas anônimas ficam só no aparelho.
- Avaliações: aparelho e IP só como hash, apagados em 1 dia (já existia).
- Segredos só em variáveis de ambiente; o front usa apenas a chave
  publicável do Supabase, e toda escrita passa por funções com RLS.

## Testes

- `npm run check`: tipos + Vitest (coletor, motor de rotas, validação da API).
- `npm run test:db`: migrations e cenários SQL num Postgres descartável
  (inclui `station_connections`).
- Fluxo do planejador verificado com Playwright no build de produção contra o
  banco real (busca, salvar, modo geográfico, offline).
