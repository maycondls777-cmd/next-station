# Auditoria de segurança — Nextsampa.online

Auditoria feita em 10/12/2026 sobre o código deste repositório e a produção
(Vercel + Supabase `dxgwufdluvajwsaoxiii`). Testes não destrutivos: escrita
no banco só dentro de transação desfeita (`rollback`), varreduras locais e
pedidos ao próprio site. Nenhum valor de segredo aparece neste relatório.

**Não é um atestado de invulnerabilidade.** É o estado verificado na data,
com o que foi corrigido, como foi testado e o que ainda depende de
configuração fora do código.

## 1. Arquitetura auditada

| Camada | Tecnologia | Exposição |
| --- | --- | --- |
| Front + API | Next.js 16 (App Router, Cache Components) na Vercel | `www.nextsampa.online`, `/api/v1/*` |
| Banco | Supabase Postgres com RLS, PostgREST | lido pelo servidor e pelo navegador com a **chave publicável** |
| Coletor | Edge Function + pg_cron, chave secreta só no Supabase | grava por `ingest_snapshot` (só `service_role`) |
| Avaliações | função `rate_line` (SECURITY DEFINER) | limite por aparelho/conexão no banco; IP e aparelho só como hash, apagados em 1 dia |
| Autenticação | **não existe** (Supabase Auth sem usuários) | — |
| Storage | nenhum bucket | — |

Dados pessoais armazenados hoje: nenhum além dos hashes temporários das
avaliações. Não há contas, e-mails, senhas, localização ou rotas no servidor.

## 2. Achados

Escala: CRÍTICO, ALTO, MÉDIO, BAIXO (definições do pedido).

### S1 — Papéis públicos com GRANT de escrita no banco · MÉDIO · Corrigido

- **Local:** privilégios padrão do Supabase no schema `public`; todas as
  tabelas e views criadas antes de `20261210220000_least_privilege.sql`.
- **Descrição:** `anon` e `authenticated` tinham INSERT/UPDATE/DELETE/TRUNCATE
  em 10 tabelas e 2 views. Quem barrava a escrita era só a RLS (sem política
  de escrita).
- **Impacto / cenário:** uma única política permissiva criada por engano no
  futuro (ou uma tabela nova sem RLS) viraria escrita pública pela API.
  TRUNCATE não passa por RLS. Hoje não era explorável pelo PostgREST (verificado:
  inserção como `anon` recusada pela RLS), por isso não é ALTO.
- **Correção:** migration revoga escrita de `anon`/`authenticated` em tudo do
  `public`, revoga sequências e muda os privilégios padrão: objetos novos
  nascem sem acesso público e cada migration concede o que precisa.
- **Teste:** `tests/db/least_privilege.test.sql` (falha sem a migration,
  passa com ela; o banco de teste agora emula os privilégios padrão do
  Supabase). Rodado também em produção dentro de transação desfeita:
  "TODOS OK" (sem escrita, leitura pública mantida, TRUNCATE como `anon`
  recusado, tabela nova nasce fechada).

### S2 — Função de gatilho com `search_path` mutável · BAIXO · Corrigido

- **Local:** `public.set_updated_at()`.
- **Correção:** `search_path = public, pg_temp` e EXECUTE revogado dos papéis
  públicos. **Teste:** mesmo arquivo de teste; advisor do Supabase.

### S3 — API sem limite de requisições · MÉDIO · Corrigido (por instância)

- **Local:** `web/app/api/v1/routes/search/route.ts`, `stations/route.ts`.
- **Cenário:** chamadas em massa ao planejador (o endpoint mais caro)
  consumiriam CPU da função e cota da Vercel.
- **Correção:** `web/lib/rate-limit.ts`, janela deslizante por IP (hash, nunca
  o IP em texto): rotas 60/min, busca de estações 120/min; resposta 429 com
  `Retry-After` e log estruturado `rate_limited`. Os demais GET são servidos
  pelo cache do CDN (`s-maxage`) e quase não chegam à função.
- **Limite conhecido:** vale por instância da função. O limite global é
  configuração da Vercel (seção 4).
- **Teste:** `tests/web/rate-limit.test.ts`; no build de produção, 30
  pedidos seguidos → 200, depois 429 com `Retry-After: 59` e log sem IP.
  O valor foi depois elevado de 30 para 60/min por causa de CGNAT das
  operadoras de celular (muitos usuários atrás do mesmo IP).

### S4 — POST sem checagem de Content-Type e tamanho declarado · BAIXO · Corrigido

- **Correção:** 415 se não for `application/json`; 413 por `Content-Length`
  antes de ler o corpo e de novo após ler (máx. 2 kB). Validação de campos já
  existia (ids por regex, estação precisa existir, preferência por lista
  fechada; campos extras são ignorados, sem mass assignment).
- **Teste:** `curl` no build de produção: 415, 413, 405 (DELETE), 400
  (campos), 200.

### S5 — Sem Content Security Policy · MÉDIO · Corrigido

- **Correção:** CSP em `web/next.config.ts`: `default-src 'self'`, scripts só
  do próprio domínio, `connect-src` só o próprio site e o Supabase do
  projeto, `frame-src` só o OpenStreetMap (Entorno), `object-src 'none'`,
  `base-uri`/`form-action 'self'`, `frame-ancestors 'none'`,
  `upgrade-insecure-requests`.
  A política é montada em `web/lib/csp.ts` (com teste). Os domínios do Google
  Maps (`*.googleapis.com`, `*.gstatic.com`, `*.google.com`, `*.ggpht.com`,
  `*.googleusercontent.com`, sempre por https) só entram quando
  `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` está definida no build; sem ela a política
  é a mesma de antes. A chave do Maps é pública por natureza (vai ao
  navegador): deve ser restrita no Google Cloud ao domínio do site e à Maps
  JavaScript API.
- **Risco residual:** `script-src` mantém `'unsafe-inline'`, exigido pelos
  scripts inline do Next. A alternativa (nonce) tornaria todas as páginas
  dinâmicas e desligaria o pré-render. Mitigação: não há `dangerouslySetInnerHTML`,
  `innerHTML` nem `eval` no código; todo texto das operadoras passa pelo escape do React.
- **Teste:** navegador (Playwright) em `/`, `/linha/4`, `/rotas`,
  `/ocorrencias`, `/estacoes`, `/rede` com Entorno aberto, avaliações e busca de
  rota: zero violações de CSP e zero erros no console.

### S6 — Cabeçalho `x-powered-by: Next.js` · BAIXO · Corrigido

`poweredByHeader: false`. Já existiam: `nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy`, `Permissions-Policy` (câmera, microfone e localização
desligados) e HSTS de 2 anos posto pela Vercel; HTTP → HTTPS com 308 (verificado).

### S7 — Detalhe técnico de erro exibido ao usuário · BAIXO · Corrigido

- **Local:** `web/components/collector-health.tsx` mostrava o erro cru do
  coletor (ex.: `TimeoutError: Signal timed out.`).
- **Correção:** mostra só qual fonte falhou. A API já respondia 503 genérico
  sem detalhe do banco; o log do servidor agora é JSON e corta a mensagem.

### S8 — CORS aberto no planejador · BAIXO · Corrigido

`POST /routes/search` deixou de enviar `Access-Control-Allow-Origin: *`:
sites de terceiros não usam o planejador pelo navegador do visitante. Os GET
de dados públicos (linhas, estações, situação) continuam abertos de propósito.
CORS não é tratado como autenticação: o limite por IP vale para qualquer cliente.

### S9 — Funções SECURITY DEFINER executáveis por `anon` · Aceito (por desenho)

`rate_line` e `line_ratings_summary` (advisor do Supabase). São a única porta
das avaliações: `line_ratings` não tem leitura nem escrita pública (tem
hashes). `rate_line` valida as entradas e limita por aparelho e conexão;
`line_ratings_summary` devolve só agregados e limita a janela a 180 min.
`line_ratings` com RLS e sem política é intencional.

### S10 — Segredos no repositório · Nenhum encontrado

- Árvore atual e **todo o histórico** varridos (gitleaks 8.24.3 + busca por
  padrões): sem chave secreta, `service_role`, chave privada ou token.
  Achados do gitleaks eram falsos positivos verificados: a chave
  **publicável** do Supabase (pública por desenho) e uma chave de telemetria
  que está no HTML público do site do Metrô, salvo como fixture de teste.
  Os "segredos" nos testes são valores falsos (`sb_secret_abc`).
- `.env*` ignorados no git, exceto `.env.example` e `web/.env.production`
  (só URL e chave publicável).
- Source maps de produção não são servidos (403).
- **Rotação:** não é necessária, porque nada vazou.

### S11 — Dependências · Nenhuma vulnerabilidade conhecida

`npm audit` (raiz e `web/`, com e sem dev): 0 vulnerabilidades.

### S12 — Cadastro aberto no Supabase Auth · BAIXO · Pendente (configuração)

Não há login no site, mas o Supabase Auth do projeto aceita cadastro por
padrão. Quem se cadastrar vira `authenticated`, que agora não tem nenhuma
escrita (S1), então o impacto é baixo. Ver seção 4.

## 3. Itens do pedido que dependem de funcionalidades ainda inexistentes

Não há contas, painel administrativo nem rotas salvas no servidor. Os alertas
por push existem desde 11/12/2026, sem contas (ver "Push" abaixo).
Logo, não existem hoje: login, senha, sessão, recuperação de senha, MFA,
RBAC, endpoints administrativos ou dados privados de outros usuários a
proteger. **Nada disso foi simulado.** Quando essas funcionalidades entrarem
(docs/PLANO.md), o desenho seguro é:

- **Autenticação:** Supabase Auth (senhas com bcrypt geridas pelo Supabase,
  nunca pelo app; link mágico ou OAuth), cookies `HttpOnly; Secure;
  SameSite=Lax` via `@supabase/ssr`, sessão renovada no servidor, logout que
  revoga o refresh token. Proteção contra força bruta e credential stuffing: limites
  nativos do Supabase Auth + CAPTCHA (Turnstile/hCaptcha) no cadastro e no login.
  Respostas iguais para "e-mail não existe" e "senha errada" (sem enumeração de usuários).
- **RBAC:** papel em `auth.users.raw_app_meta_data.role` (o usuário não altera
  esse campo): `user`, `moderator`, `admin`, `owner`. Conferido no servidor e
  nas políticas RLS (`auth.jwt() -> 'app_metadata' ->> 'role'`), nunca pelo
  front. MFA (TOTP do Supabase) obrigatório para `admin`/`owner`, exigindo `aal2`.
- **Rotas salvas:** tabela `saved_routes(user_id uuid default auth.uid())` com
  RLS `using (user_id = auth.uid()) with check (user_id = auth.uid())` para
  select/insert/update/delete. Teste SQL com dois usuários garantindo que um não lê nem altera o outro.
- **Push (implementado, migration `20261211130000_push_alerts.sql`):**
  - Sem contas: cada aparelho é uma inscrição (endpoint do serviço de push + chaves
    públicas do navegador + linhas). Nada pessoal; o endpoint é uma URL secreta,
    e quem a conhece é o dono (cancelar exige o endpoint).
  - `push_subscriptions`, `push_line_state` e `push_subscribe_log` com RLS e sem
    privilégio para `anon`/`authenticated`; escrita só por `push_subscribe` /
    `push_unsubscribe` (SECURITY DEFINER, validação de formato).
  - Endpoint só dos serviços de push dos navegadores (FCM, Mozilla, Apple, WNS),
    conferido no banco e de novo antes de enviar: o envio não vira proxy para
    URLs arbitrárias (SSRF).
  - Limite: 20 inscrições novas ou alteradas por rede por hora (IP só como hash,
    apagado em 1 h).
  - Chave VAPID privada gerada no servidor (Edge Function) e guardada só no Vault;
    nunca passou pelo código, pelo chat ou pelo navegador. Só `service_role` lê.
  - Envio só pelo coletor (`push_due_alerts` + `push_report`, só `service_role`),
    nunca por pedido de usuário. No máximo 1 aviso por linha a cada 10 min
    (o seguinte leva a situação mais recente); `Topic` por linha no serviço de
    push substitui aviso ainda não entregue. Inscrição removida com 404/410 ou
    5 falhas seguidas.
  - Testes: `tests/db/push_alerts.test.sql` e `tests/live/push.test.ts`.

## 4. O que você precisa configurar fora do código

| Onde | O quê | Por quê |
| --- | --- | --- |
| Vercel → projeto `web` → Firewall → Rules | Regra de **rate limit**: caminho `/api/v1/routes/search`, 60 req/min por IP, ação 429; e `/api/v1/*`, 300 req/min por IP | limite global (o do código vale por instância) |
| Vercel → Firewall | Ativar **Bot Protection** (modo "log" primeiro, depois "challenge") e o Attack Challenge Mode só em incidente | scraping e automação abusiva |
| Vercel → Account / Team settings | **2FA** obrigatório em todas as contas com acesso; revisar membros do time NMB | acesso ao painel = acesso ao deploy |
| Supabase → Account → Security | **MFA** na conta da organização | acesso total ao banco |
| Supabase → Authentication → Sign In / Providers | Desligar **"Allow new users to sign up"** até existir login no site | S12 |
| Supabase → Database → Backups | Confirmar backups diários; considerar PITR no plano pago | recuperação |
| GitHub → Settings → Branches | Proteger `main`: exigir o CI (`security` e `test`) verde antes de merge | pipeline |
| GitHub → Settings → Code security | Ativar Dependabot alerts e secret scanning push protection | dependências e segredos |
| Registro do domínio | Ativar bloqueio de transferência e 2FA no registrador; registrar alertas para domínios parecidos (ex.: monitoramento de typosquatting) | marca e fraude |

HSTS com `includeSubDomains; preload` só depois de confirmar que todo
subdomínio de `nextsampa.online` serve HTTPS.

## 5. Pipeline

`.github/workflows/ci.yml` ganhou o job `security`:

- gitleaks em todo o histórico, com o binário conferido por SHA-256 e o config `.gitleaks.toml`.
  Regra extra para chaves `sb_secret_`; o canário com segredo falso é detectado.
- `npm audit --omit=dev --audit-level=high` na raiz e em `web/`.

Também foi adicionado o `.github/dependabot.yml` (npm e Actions, semanal).

**Política de severidade:** vulnerabilidade alta ou crítica em dependência de
**produção** bloqueia o CI. Moderada, baixa ou só de desenvolvimento vira PR do
Dependabot, analisada caso a caso.

## 6. Arquivos alterados

- `supabase/migrations/20261210220000_least_privilege.sql` (aplicada em produção)
- `scripts/test-db.sh` (emula privilégios padrão do Supabase), `tests/db/least_privilege.test.sql`
- `web/lib/rate-limit.ts`, `web/lib/http.ts`, `tests/web/rate-limit.test.ts`
- `web/app/api/v1/routes/search/route.ts`, `web/app/api/v1/stations/route.ts`
- `web/next.config.ts` (CSP, `poweredByHeader`)
- `web/components/collector-health.tsx`
- `.gitleaks.toml`, `.github/workflows/ci.yml`, `.github/dependabot.yml`

## 7. Testes executados

| Teste | Resultado |
| --- | --- |
| `npm run check` (tipos + Vitest) | 111 testes ok |
| `npm run test:db` (6 arquivos SQL, inclusive menor privilégio) | ok |
| Menor privilégio em produção (transação desfeita) | ok |
| Advisor de segurança do Supabase | restam só S9 (aceito) |
| gitleaks (histórico) / canário | 0 vazamentos / canário detectado |
| `npm audit` raiz e web | 0 vulnerabilidades |
| API no build de produção: 400/405/413/415/429 | ok |
| Navegador: CSP, avaliações, Entorno, planejador, service worker | 0 violações, 0 erros |
| Regressão visual das páginas | sem mudanças além do texto de S7 |

## 8. Riscos residuais e próximos passos

1. `'unsafe-inline'` em `script-src` (S5). Reavaliar quando o SRI do Next sair do experimental.
2. Limite por instância (S3) até a regra do firewall da Vercel ser criada.
3. A chave publicável permite a qualquer um ler os dados públicos direto no
   PostgREST, sem passar pela API. É por desenho (os dados são públicos);
   a proteção é a RLS + menor privilégio. Se o volume virar problema, mover a leitura
   do navegador para a API e restringir a chave.
4. Revisar este relatório quando entrarem login, admin e push (seção 3).
