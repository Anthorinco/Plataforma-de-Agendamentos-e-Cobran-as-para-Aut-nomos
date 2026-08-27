# 📋 Catálogo Completo de Bugs, Inconsistências e Erros do Projeto

> **Status da Auditoria:** Concluída  
> **Modo de Operação:** Diagnóstico e Catalogação Estrita (Nenhum bug foi corrigido nesta etapa, conforme solicitado)  
> **Metodologia Aplicada:** *Systematic Debugging* (Análise estática de código, execução de testes unitários e de integração, inspeção de schema vs. banco relacional Neon, testes em navegador real via automação Playwright Chromium headless, rastreamento de logs e cabeçalhos de rede).  
> **Data da Auditoria:** Agosto de 2026  

---

## 🧭 Sumário Executivo e Matriz de Riscos

Durante a auditoria exaustiva do projeto **agendaJá**, foram identificadas **17 ocorrências** distribuídas entre falhas de persistência no banco de dados, condições de corrida em agendamentos, quebras de convenção do Next.js 16 / React 19, bloqueios de segurança (CSP), incompatibilidades de drivers e falhas na experiência do usuário (desktop e mobile).

| ID | Título do Bug / Inconsistência | Categoria | Localização Principal | Prioridade |
|---|---|---|---|:---:|
| **BUG-01** | Tabela `HistoricoReserva` inexistente no banco Neon | Banco de Dados / Core | `prisma/schema.prisma` / `ciclo-reserva.ts:88` | 🔴 **CRÍTICA** |
| **BUG-02** | Tabela `EntregaNotificacao` inexistente no banco Neon | Banco de Dados / Notificações | `prisma/schema.prisma` / `processar-lembretes.ts:59` | 🔴 **CRÍTICA** |
| **BUG-03** | Prop de recuperação quebrada nos manipuladores `error.tsx` (`retry` vs `reset`) | Frontend / Next.js App Router | `app/p/[slug]/error.tsx`, `erro-rota-publica.tsx` | 🔴 **CRÍTICA** |
| **BUG-04** | Condição de corrida (Double Booking) em agendamentos concorrentes | Concorrência / Negócio | `ciclo-reserva.ts:245-288` | 🟠 **ALTA** |
| **BUG-05** | Alocação inadequada de conexão no driver PostgreSQL (`pg@9.0 Deprecation`) | Infraestrutura / Driver PG | `src/compartilhado/prisma.ts:26` | 🟠 **ALTA** |
| **BUG-06** | Diretiva `script-src` do CSP violando e bloqueando scripts do Clerk | Segurança / Cabeçalhos HTTP | `next.config.ts:3-15` | 🟠 **ALTA** |
| **BUG-07** | Variáveis obrigatórias da Evolution API ausentes no `.env` | Integrações / WhatsApp | `configuracao.ts:5-11` / `.env` | 🟠 **ALTA** |
| **BUG-08** | Trava estrita de versão do Node.js nos testes de integração | Testes / DevOps | `scripts/testar-integracao.mjs:117` | 🟠 **ALTA** |
| **BUG-09** | Páginas públicas inexistentes retornando status HTTP 200 (Soft 404) | SEO / Roteamento Next.js | `app/p/[slug]/page.tsx:33`, `reserva/page.tsx:32` | 🟡 **MÉDIA** |
| **BUG-10** | Aba de Integrações Opcionais ausente na barra de navegação mobile | UI / Responsividade | `componentes/painel/navegacao-painel.tsx:69` | 🟡 **MÉDIA** |
| **BUG-11** | Validação rígida de origem no checkout do Stripe (`validarUrlRetorno`) | Pagamentos / Stripe | `modulos/assinaturas/acoes.ts:27-32` | 🟡 **MÉDIA** |
| **BUG-12** | Inconsistência na exibição do tempo previsto de atendimento ao cliente | UI / Experiência do Cliente | `modulos/servicos/index.ts:112` | 🟡 **MÉDIA** |
| **BUG-13** | Uso de API descontinuada do Clerk no Proxy (`createRouteMatcher`) | Autenticação / Clerk | `src/proxy.ts:1-9` | 🟡 **MÉDIA** |
| **BUG-14** | Bloqueio de popups no atalho de conversa WhatsApp da Agenda | UX / Navegador | `modulos/agenda/agenda-profissional.tsx:192` | 🟡 **MÉDIA** |
| **BUG-15** | Diretórios de integração com Google Calendar órfãos e vazios | Organização / Código Morto | `src/app/api/integracoes/google/` | 🟢 **BAIXA** |
| **BUG-16** | Ausência do handler `GET` para validação de webhook da Meta Cloud API | Webhooks / WhatsApp | `src/app/api/webhooks/whatsapp/route.ts` | 🟢 **BAIXA** |
| **BUG-17** | Limitação de remetente do domínio gratuito do Resend (`onboarding@resend.dev`)| E-mails / Produção | `.env:56` / `resend.ts` | 🟢 **BAIXA** |

---

## 🔴 1. Bugs de Prioridade Crítica

---

### 🐛 BUG-01: Tabela `HistoricoReserva` inexistente no banco de dados Neon PostgreSQL
* **Prioridade:** 🔴 **CRÍTICA**
* **Localização Exata:**
  * [`prisma/schema.prisma`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/prisma/schema.prisma#L231-L244) (Linhas 231 a 244)
  * [`src/modulos/agenda/ciclo-reserva.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/agenda/ciclo-reserva.ts#L88-L97) (Linhas 88 a 97 e 293 a 320)
  * [`src/modulos/agenda/consultas.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/agenda/consultas.ts#L106-L115) (Linhas 106 a 115)
* **Sintoma Observado no Navegador e Servidor:**
  Ao finalizar o agendamento em qualquer perfil público (ex.: `/p/anthonitattoo`), após preencher nome, e-mail, telefone e clicar em *"Finalizar Agendamento"*, o formulário trava ou exibe erro genérico. No terminal do servidor, o Next.js registra a seguinte falha de banco:
  ```text
  code: 'P2021',
  meta: {
    modelName: 'Reserva',
    driverAdapterError: Error [DriverAdapterError]: TableDoesNotExist (relation "HistoricoReserva" does not exist)
  }
  ```
* **Causa Raiz Técnica:**
  O modelo `model HistoricoReserva` está declarado no `schema.prisma`. Entretanto, as migrações DDL aplicadas no banco de dados Neon nunca executaram o comando `CREATE TABLE "HistoricoReserva"`. No momento da criação da reserva (`transacao.reserva.create`), o Prisma tenta inserir o registro em cascata na relação `historico: { create: { ... } }`, além da função auxiliar `registrarHistorico` acionar `transacao.historicoReserva.create`. A ausência física da tabela no PostgreSQL aborta a transação imediatamente com rollback.
* **Impacto no Sistema:**
  **Bloqueio de 100% dos agendamentos.** Nenhum cliente consegue criar reservas, e o profissional não consegue confirmar, recusar ou concluir reservas existentes.

---

### 🐛 BUG-02: Tabela `EntregaNotificacao` inexistente no banco de dados Neon PostgreSQL
* **Prioridade:** 🔴 **CRÍTICA**
* **Localização Exata:**
  * [`prisma/schema.prisma`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/prisma/schema.prisma#L359-L376) (Linhas 359 a 376)
  * [`src/modulos/agenda/ciclo-reserva.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/agenda/ciclo-reserva.ts#L115) (Linhas 115, 148 e 168)
  * [`src/modulos/notificacoes/processar-lembretes.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/notificacoes/processar-lembretes.ts#L59-L65) (Linhas 59 a 65)
  * [`src/app/api/cron/lembretes/route.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/app/api/cron/lembretes/route.ts#L17-L24) (Linhas 17 a 24)
* **Sintoma Observado no Navegador e Servidor:**
  Ao disparar a automação diária via `GET /api/cron/lembretes` (mesmo com token `Authorization: Bearer <CRON_SECRET>` válido), a rota falha com status `HTTP 503` e corpo `{"executado": false}`. O log operacional registra:
  ```json
  {"nivel":"erro","evento":"cron_lembretes_falhou","erroCodigo":"P2021","registradoEm":"..."}
  ```
* **Causa Raiz Técnica:**
  Assim como no `BUG-01`, a tabela `EntregaNotificacao` não foi criada no banco de dados relacional Neon. O job agendador chama `prisma.entregaNotificacao.createMany(...)`, gerando a exceção `42P01: relation "EntregaNotificacao" does not exist`.
* **Impacto no Sistema:**
  Nenhum lembrete de atendimento (por e-mail ou WhatsApp) é registrado ou enviado aos clientes, quebrando o sistema de notificações 24h antes do horário.

---

### 🐛 BUG-03: Prop de recuperação quebrada nos manipuladores de erro (`error.tsx`)
* **Prioridade:** 🔴 **CRÍTICA**
* **Localização Exata:**
  * [`src/app/p/[slug]/error.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/app/p/%5Bslug%5D/error.tsx#L5-L10) (Linhas 5 a 10)
  * [`src/app/profissionais/error.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/app/profissionais/error.tsx#L5-L10) (Linhas 5 a 10)
  * [`src/app/reserva/[token]/error.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/app/reserva/%5Btoken%5D/error.tsx#L5-L10) (Linhas 5 a 10)
  * [`src/componentes/erro-rota-publica.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/componentes/erro-rota-publica.tsx#L10-L16) (Linhas 10 a 16 e 32 a 34)
* **Sintoma Observado no Navegador:**
  Quando ocorre uma falha não tratada e o Next.js renderiza o Error Boundary público, a tela apresenta a mensagem *"Não foi possível abrir esta página"* com o botão *"Tentar novamente"*. Ao clicar no botão, **nada acontece**, nenhuma requisição é disparada e a página permanece inerte.
* **Causa Raiz Técnica:**
  A convenção estrita do Next.js App Router injeta duas propriedades em componentes `error.tsx`:
  `{ error: Error & { digest?: string }, reset: () => void }`.
  Os três arquivos `error.tsx` declararam a assinatura `{ error, retry }`. Como o Next.js passa `reset`, o argumento `retry` recebe `undefined`. No componente compartilhado `ErroRotaPublica`, o botão possui `onClick={retry}`, ou seja, `onClick={undefined}`.
* **Impacto no Sistema:**
  A barreira de recuperação do usuário em caso de falhas temporárias de rede ou servidor é completamente inoperante.

---

## 🟠 2. Bugs de Prioridade Alta

---

### 🐛 BUG-04: Vulnerabilidade de Condição de Corrida (Race Condition) / Double Booking em Agendamentos Simultâneos
* **Prioridade:** 🟠 **ALTA**
* **Localização Exata:**
  * [`src/modulos/agenda/ciclo-reserva.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/agenda/ciclo-reserva.ts#L245-L288) (Linhas 245 a 288)
  * [`prisma/schema.prisma`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/prisma/schema.prisma#L226-L229) (Linhas 226 a 229)
* **Sintoma Observado:**
  Se dois clientes selecionarem o mesmo horário de um profissional popular (ex: sábado às 14h00) e clicarem para agendar no mesmo instante, o sistema permite que ambos os agendamentos sejam confirmados no mesmo horário para o mesmo autônomo.
* **Causa Raiz Técnica:**
  1. A chamada `prisma.$transaction(...)` roda sob o nível padrão de isolamento do PostgreSQL (`Read Committed`).
  2. A verificação de disponibilidade (`validarIntervaloDisponivel`) executa uma query de leitura `SELECT ... FROM "Reserva"` que **não adquire lock de linha** (`FOR UPDATE`) e não utiliza travas de concorrência no nível do profissional.
  3. No banco de dados, o modelo `Reserva` possui apenas índices normais (`@@index([perfilProfissionalId, inicio, fim])`), sem nenhuma constraint de exclusão (`EXCLUDE USING gist`) ou chave única com proteção de sobreposição temporal (`tstzrange`).
  4. Ambas as transações paralelas leem o slot como livre ao mesmo tempo e ambas efetuam o `INSERT`, resultando em agendamento duplo.
* **Impacto no Sistema:**
  Risco severo à integridade do negócio e à reputação do profissional autônomo, gerando constrangimento de clientes marcados no mesmo momento.

---

### 🐛 BUG-05: Alocação inadequada de conexão no driver PostgreSQL (`pg@9.0 Deprecation`)
* **Prioridade:** 🟠 **ALTA**
* **Localização Exata:**
  * [`src/compartilhado/prisma.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/compartilhado/prisma.ts#L26-L28) (Linhas 26 a 28)
  * [`src/app/p/[slug]/page.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/app/p/%5Bslug%5D/page.tsx#L24-L31) (Linhas 24 a 31)
  * [`src/app/painel/agenda/page.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/app/painel/agenda/page.tsx#L67-L79) (Linhas 67 a 79)
* **Sintoma Observado:**
  Durante a navegação em páginas que realizam `Promise.all` com múltiplas queries no Prisma, o Node.js emite repetidamente:
  ```text
  (node:25343) DeprecationWarning: Calling client.query() when the client is already executing a query is deprecated and will be removed in pg@9.0. Use async/await or an external async flow control mechanism instead.
  ```
* **Causa Raiz Técnica:**
  Em `src/compartilhado/prisma.ts`, o adaptador é inicializado como:
  ```typescript
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
  ```
  Ao receber apenas a string de conexão em vez de uma instância de `pg.Pool`, o adaptador aloca uma conexão direta ou pool insuficiente para consultas paralelas. Na próxima versão principal do driver `pg` (v9.0), isso deixará de ser um warning e lançará uma exceção fatal.
* **Impacto no Sistema:**
  Incompatibilidade futura iminente e risco de travamento de consultas concorrentes em produção.

---

### 🐛 BUG-06: Diretiva `script-src` do CSP violando e bloqueando scripts do Clerk
* **Prioridade:** 🟠 **ALTA**
* **Localização Exata:**
  * [`next.config.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/next.config.ts#L3-L15) (Linhas 3 a 15)
* **Sintoma Observado:**
  Ao abrir qualquer página da aplicação com o DevTools do navegador aberto, centenas de alertas de violação de política de segurança são emitidos:
  ```text
  [BROWSER CONSOLE] info Loading the script 'https://crisp-lizard-44.clerk.accounts.dev/npm/@clerk/ui@1.30.8/dist/...' violates the following Content Security Policy directive: "script-src 'self'". Note that 'script-src-elem' was not explicitly set...
  [BROWSER CONSOLE] info Creating a worker from 'blob:http://localhost:3000/...' violates directive: "script-src 'self'".
  ```
* **Causa Raiz Técnica:**
  A política declarada em `politicaCspRelatorio` possui:
  `"script-src 'self'"`
  Embora o domínio `https://*.clerk.accounts.dev` tenha sido incluído em `connect-src` e `frame-src`, ele **não foi incluído em `script-src`**, nem foram declarados `worker-src 'self' blob:` e `script-src-elem`.
* **Impacto no Sistema:**
  Atualmente o cabeçalho está como `Content-Security-Policy-Report-Only`. No momento em que for promovido para `Content-Security-Policy` ativo para produção, o Clerk será sumariamente bloqueado pelo navegador, quebrando todo o login e cadastro do sistema.

---

### 🐛 BUG-07: Variáveis obrigatórias da Evolution API ausentes no `.env`
* **Prioridade:** 🟠 **ALTA**
* **Localização Exata:**
  * [`src/modulos/integracoes/whatsapp/configuracao.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/integracoes/whatsapp/configuracao.ts#L5-L11) (Linhas 5 a 11 e 49 a 68)
  * [`.env`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/.env#L44-L46) (Linhas 44 a 46)
* **Sintoma Observado:**
  Qualquer ação de conexão com a Evolution API em ambiente real falha com:
  `ErroAplicacao: INTEGRACAO_INDISPONIVEL (A integração com WhatsApp não está configurada.)`
* **Causa Raiz Técnica:**
  A função `carregarConfiguracaoEvolution()` valida as variáveis de ambiente com o Zod:
  ```typescript
  const esquemaConfiguracao = z.object({
    EVOLUTION_API_URL: z.url(),
    EVOLUTION_API_HOST_PERMITIDO: z.string().trim().min(1),
    EVOLUTION_API_KEY: z.string().trim().min(16),
    EVOLUTION_WEBHOOK_PUBLIC_URL: z.url(),
    WHATSAPP_MAX_INSTANCES: z.coerce.number().int().min(1).max(100).default(1),
  });
  ```
  No entanto, o `.env` possui apenas `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e `EVOLUTION_INSTANCE_NAME`. As chaves `EVOLUTION_API_HOST_PERMITIDO` e `EVOLUTION_WEBHOOK_PUBLIC_URL` não existem no `.env`.
* **Impacto no Sistema:**
  Impossibilidade de utilizar e configurar instâncias reais do WhatsApp.

---

### 🐛 BUG-08: Trava estrita de versão do Node.js nos testes de integração (`testar-integracao.mjs`)
* **Prioridade:** 🟠 **ALTA**
* **Localização Exata:**
  * [`scripts/testar-integracao.mjs`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/scripts/testar-integracao.mjs#L117-L119) (Linhas 117 a 119)
* **Sintoma Observado:**
  Ao rodar o comando oficial `npm run test:integracao`, a execução é abortada no primeiro segundo:
  ```text
  Error: Os testes de integração exigem Node.js 24.x. Execute `nvm use`.
      at file:///.../scripts/testar-integracao.mjs:118:9
  Node.js v26.7.0
  ```
* **Causa Raiz Técnica:**
  A linha 117 contém `if (Number(process.versions.node.split(".")[0]) !== 24)`. Essa verificação rejeita qualquer versão recente de Node.js instalada na máquina do desenvolvedor (o ambiente atual roda Node.js v26.7.0).
* **Impacto no Sistema:**
  Impede a validação de integração no pipeline local e de CI sem um downgrade forçado para Node 24.

---

## 🟡 3. Bugs de Prioridade Média

---

### 🐛 BUG-09: Páginas públicas inexistentes retornando status HTTP 200 (Soft 404)
* **Prioridade:** 🟡 **MÉDIA**
* **Localização Exata:**
  * [`src/app/p/[slug]/page.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/app/p/%5Bslug%5D/page.tsx#L33-L41) (Linhas 33 a 41)
  * [`src/app/reserva/[token]/page.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/app/reserva/%5Btoken%5D/page.tsx#L31-L33) (Linhas 31 a 33)
* **Sintoma Observado no Navegador:**
  Ao requisitar `/p/slug-inexistente-123` ou `/reserva/token-falso-456`, a resposta do servidor chega com status **`200 OK`**, renderizando a mensagem de erro no corpo da página.
* **Causa Raiz Técnica:**
  As páginas do App Router tratam a falha de busca renderizando o componente `<ErroConteudo />`, em vez de disparar a função `notFound()` do pacote `next/navigation`.
* **Impacto no Sistema:**
  Gera penalidades severas de SEO (Soft 404) em indexadores de busca e engana clientes HTTP e webhooks que esperam status `404 Not Found`.

---

### 🐛 BUG-10: Aba de "Integrações Opcionais" ausente na barra de navegação mobile
* **Prioridade:** 🟡 **MÉDIA**
* **Localização Exata:**
  * [`src/componentes/painel/navegacao-painel.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/componentes/painel/navegacao-painel.tsx#L49-L59) (Linhas 49 a 59 e 69 a 71)
* **Sintoma Observado no Navegador (Mobile Viewport):**
  Ao acessar o painel administrativo em um dispositivo móvel (ou redimensionar a tela para largura de smartphone), a barra de navegação inferior exibe apenas: *Início, Agenda, Serviços, Perfil e Plano*. Não existe nenhum botão ou atalho para navegar até `/painel/integracoes`.
* **Causa Raiz Técnica:**
  O link para `/painel/integracoes` foi declarado unicamente dentro da tag `<aside>` (renderizada apenas em telas `lg:` desktop). O elemento `<nav aria-label="Painel móvel">` itera apenas sobre a lista estática `itens`, que não inclui a rota de integrações.
* **Impacto no Sistema:**
  Profissionais autônomos que gerenciam seus negócios exclusivamente pelo celular não conseguem acessar as configurações de integração.

---

### 🐛 BUG-11: Validação rígida de origem no checkout do Stripe (`validarUrlRetorno`)
* **Prioridade:** 🟡 **MÉDIA**
* **Localização Exata:**
  * [`src/modulos/assinaturas/acoes.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/assinaturas/acoes.ts#L27-L32) (Linhas 27 a 32 e 89 a 90)
* **Sintoma Observado:**
  Se o profissional acessar a aplicação através de `http://127.0.0.1:3000` ou pelo IP local (ex.: `http://192.168.0.111:3000`) e clicar para assinar o plano, a Server Action é rejeitada com:
  `DADOS_INVALIDOS: A URL de retorno não é permitida.`
* **Causa Raiz Técnica:**
  A função `validarUrlRetorno` executa:
  ```typescript
  if (!origemAplicacao || new URL(url).origin !== new URL(origemAplicacao).origin) {
    throw new ErroAplicacao("DADOS_INVALIDOS", "A URL de retorno não é permitida.");
  }
  ```
  Se o `.env` estiver com `NEXT_PUBLIC_APP_URL=http://localhost:3000`, qualquer origem alternativa dispara o erro.
* **Impacto no Sistema:**
  Bloqueio do fluxo de pagamento em ambientes de homologação, testes locais em redes Wi-Fi ou domínios alternativos.

---

### 🐛 BUG-12: Inconsistência na exibição do tempo previsto de atendimento ao cliente
* **Prioridade:** 🟡 **MÉDIA**
* **Localização Exata:**
  * [`src/modulos/servicos/index.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/servicos/index.ts#L112-L115) (Linhas 112 a 115 e 123 a 124)
  * [`src/modulos/agenda/componentes/fluxo-reserva.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/agenda/componentes/fluxo-reserva.tsx#L412) (Linha 412)
* **Sintoma Observado no Navegador:**
  Na tela pública de agendamento, ao selecionar um serviço cuja duração seja de 45 minutos com intervalo de 15 minutos pós-atendimento para limpeza, o resumo para o cliente exibe:
  *"Tempo previsto: 1 hora"*.
* **Causa Raiz Técnica:**
  A função `calcularCombinacaoServicos` calcula `duracaoTotalMinutos` somando a duração real do atendimento com o `intervaloAposMinutos`. Embora a soma seja necessária para travar a agenda do profissional, a UI pública do cliente consome esse mesmo campo como se fosse o tempo de atendimento do cliente.
* **Impacto no Sistema:**
  Confusão para o cliente sobre a duração real do serviço contratado.

---

### 🐛 BUG-13: Uso de API descontinuada do Clerk no Proxy (`createRouteMatcher`)
* **Prioridade:** 🟡 **MÉDIA**
* **Localização Exata:**
  * [`src/proxy.ts`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/proxy.ts#L1-L9) (Linhas 1 a 9)
* **Sintoma Observado:**
  Aviso emitido na inicialização do servidor:
  ```text
  Clerk - DEPRECATION WARNING: "createRouteMatcher" is deprecated and will be removed in the next major release.
  Use resource-based auth checks instead. Move auth checks into each page, layout, API route, or Server Function that accesses protected data.
  ```
* **Causa Raiz Técnica:**
  O middleware do Clerk (`src/proxy.ts`) utiliza `createRouteMatcher(["/painel(.*)"])` e `auth.protect()`, padrão que a equipe do Clerk descontinuou em favor de checagens orientadas a recursos.
* **Impacto no Sistema:**
  A aplicação sofrerá quebra imediata de build ou runtime quando o pacote `@clerk/nextjs` for atualizado para sua próxima versão principal.

---

### 🐛 BUG-14: Bloqueio de popups no atalho de conversa WhatsApp da Agenda
* **Prioridade:** 🟡 **MÉDIA**
* **Localização Exata:**
  * [`src/modulos/agenda/componentes/agenda-profissional.tsx`](file:///home/anthoni/Coding/Plataforma%20de%20Agendamentos%20e%20Cobran%C3%A7as%20para%20Aut%C3%B4nomos/src/modulos/agenda/componentes/agenda-profissional.tsx#L190-L210) (Linhas 190 a 210)
* **Sintoma Observado no Navegador:**
  Na tela de Agenda (`/painel/agenda`), ao clicar no botão de WhatsApp de um cliente, alguns navegadores (como Safari e Chrome com bloqueador ativado) bloqueiam a abertura da guia ou deixam uma aba em branco (`about:blank`) travada.
* **Causa Raiz Técnica:**
  A função `abrirWhatsappCliente` dispara `window.open("about:blank", "_blank")` dentro do callback de uma transição assíncrona (`useTransition`) que executa um `await` antes de alterar a URL da janela (`novaJanela.location.href = ...`). Navegadores modernos consideram abertura de janelas após chamadas assíncronas como pop-ups não solicitados.
* **Impacto no Sistema:**
  Falha intermitente ao tentar iniciar conversa com clientes pelo WhatsApp.
