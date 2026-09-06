# Guia de Ações do Usuário para Entrada em Produção (Atualizado)

> **Propósito deste documento:** Este é o manual consolidado e atualizado com o status real de cada serviço externo do **AgendaJá**. 
> 
> Ele documenta tudo o que **já foi configurado, testado e validado**, bem como as **únicas 3 ações finais** que dependem de configuração nos seus painéis de serviços terceiros (Stripe, Cloudflare e Resend).

---

## 🧭 Quadro Geral de Status (Atualizado — Setembro/2026)

| Módulo / Serviço | Status Real | O que já foi Feito & Testado | O que Falta Fazer |
| :--- | :---: | :--- | :--- |
| **1. Banco de Dados (Neon)** | ✅ **100% CONCLUÍDO** | Migrações (7), constraints de sobreposição, pooler e `DIRECT_URL` validados em produção. | Nenhuma ação necessária. |
| **2. Autenticação (Clerk)** | ✅ **100% CONCLUÍDO** | Instância de Produção (`pk_live_...`), auto-proxy `/__clerk` ativo (HTTP 200). Login e cadastro operacionais. | Login social Google (opcional). |
| **3. Hospedagem (Vercel)** | ✅ **100% CONCLUÍDO** | Deploy ativo em `https://agendaja-three.vercel.app`, Node 24.x, Cron ativo, região `gru1` (SP). | Nenhuma ação necessária. |
| **4. WhatsApp (Evolution / VPS)** | ✅ **100% CONECTADO & OPERACIONAL** | Conectado ao número `557996630993`, instância ativa, webhook validado, testes reais de agendamento executados, correções de UX e loop aplicadas. | *(Opcional)* Túnel permanente com domínio próprio. |
| **5. Painel do SaaS (Agenda / Gestão)** | ✅ **100% CONCLUÍDO** | Gestão de reservas, abas de calendário, serviços, e novo card prioritário de **Reservas Pendentes** no topo do `/painel`. | Nenhuma ação necessária. |
| **6. Pagamentos (Stripe)** | 🟡 **AGUARDANDO WEBHOOK** | Página de preços `#precos`, Termos, Privacidade, Reembolso e rotas de Checkout ativas. | **Registrar Webhook** no painel da Stripe e colar segredo na Vercel. |
| **7. Anti-Bot (Turnstile)** | 🟡 **AÇÃO NO PAINEL** | Componente e chaves de validação ativas nos formulários públicos. | **Adicionar domínio** `agendaja-three.vercel.app` no painel Cloudflare. |
| **8. E-mails (Resend)** | 🟡 **PENDENTE DOMÍNIO** | Chave de API integrada no código e templates de e-mail prontos. | **Validar domínio próprio** no Resend e atualizar remetente na Vercel. |

---

## 1. Banco de Dados Neon (PostgreSQL)

- [x] **Migrações e Modelagem:** 7 migrações aplicadas, extensões (`btree_gist`), triggers de imutabilidade e proteção contra sobreposição ativas.
- [x] **Variáveis de Conexão:** 
  - `DATABASE_URL`: Conexão com pooler (porta 5432) validada para consultas em alta escala.
  - `DIRECT_URL`: Conexão direta validada para o Prisma executar DDL com segurança.
- [x] **Backups:** Retenção contínua (Point-in-Time Restore) habilitada nativamente pela Neon.

> **Status:** 100% Concluído e verificado. Nenhuma ação pendente.

---

## 2. Autenticação com Clerk

- [x] **Ambiente de Produção Ativo:** Instância de produção configurada com as chaves oficiais:
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_Y2xlcmsuYWdlbmRhamEtdGhyZWUudmVyY2VsLmFwcCQ`
  - `CLERK_SECRET_KEY=sk_live_...`
- [x] **Auto-Proxy no Next.js:** Rota `/__clerk/:path*` configurada em `src/proxy.ts` respondendo com `HTTP 200` diretamente na URL da Vercel.
- [x] **Rotas de Roteamento:** `/entrar`, `/cadastro`, `/painel` e `/painel/perfil` totalmente integradas.
- [x] **E-mails de Autenticação:** Códigos de verificação e links de acesso funcionando pela infraestrutura do Clerk.
- [ ] *(Opcional / Futuro)* **Google OAuth:** Ativar login social com Google quando finalizar a tela de consentimento no Google Cloud Console.

> **Status:** 100% Operacional para login e cadastro por e-mail e código.

---

## 3. Hospedagem e Deploy na Vercel

- [x] **Deploy de Produção:** Aplicação no ar e rápida em **`https://agendaja-three.vercel.app`**.
- [x] **Node.js 24.x:** Configurado nas opções do projeto.
- [x] **Variáveis de Ambiente:** Todas as variáveis de banco, autenticação, Evolution API e integrações cadastradas.
- [x] **Cron Jobs de Automação:** Rota `/api/cron/lembretes` agendada diariamente via `vercel.json` e ativa na Vercel com segredo `CRON_SECRET`.
- [x] **Latência Otimizada (São Paulo):** Região serverless configurada para `gru1` em `vercel.json`, ficando no mesmo datacenter regional do banco Neon.
- [x] **Bypass de Proxy:** Rota `/api/webhooks/whatsapp` isolada do proxy do Clerk, reduzindo overhead de processamento a cada mensagem recebida.

> **Status:** 100% Concluído e verificado.

---

## 4. WhatsApp com Evolution API na VPS (Conectado, Operacional e Testado)

O WhatsApp está **totalmente configurado, pareado e funcionando em produção**:

- [x] **VPS Blindada:** Docker, Postgres, Redis e Evolution API rodando com a porta 8080 fechada para acessos externos diretos.
- [x] **Cloudflare Tunnel:** Conexão HTTPS segura ativa via `cloudflared`.
- [x] **Instância Conectada:** Instância `agendaja-15540e53-100c-48cf-a486-f9ae6bbe1a2f` conectada com sucesso ao número `557996630993`.
- [x] **Webhook Ativo:** Evolution enviando eventos `MESSAGES_UPSERT` para `https://agendaja-three.vercel.app/api/webhooks/whatsapp` autenticado com Bearer Token.
- [x] **Robô Habilitado na Vercel:** Variável `WHATSAPP_BOT_ENABLED=true` ativa.
- [x] **Fluxo Completo Testado e Aprovado:** Conversa real de agendamento de ponta a ponta realizada com cliente real (Miqueias Chaves Araujo).
- [x] **Correções Críticas Aplicadas e Publicadas:**
  1. **Silenciamento de Mensagens Casuais:** Mensagens de texto livre recebidas no `MENU_PRINCIPAL` não acionam repetição do menu em loop.
  2. **Finalização Automática de Sessão:** Ao concluir um agendamento (`SOLICITANDO_NOME`), a sessão muda para `FINALIZADA`, liberando o chat para conversa natural entre o profissional e o cliente sem interferência do robô.
  3. **Comandos Universais:** `SAIR` (encerra o atendimento em qualquer etapa) e `CANCELAR` (avisa interrupção de fluxo sem apagar agendamento prévio). Suporte a acentos (`INÍCIO`, `SERVIÇOS`).
  4. **Correção de Skew de Relógio:** Tolerância de 10 segundos na entrega imediata, eliminando retenção desnecessária de mensagens na fila.
  5. **Validação Rígida de Entradas:** Proteção contra índices mal formatados (`1abc`, `1.5`), aceitação de datas em formatos `DD/MM/AAAA` e `AAAA-MM-DD` com validação de calendário real.
  6. **Resumo Detalhado de Pagamento:** Instruções completas de sinal e total com fuso horário correto do profissional.
  7. **Botão de Agendamento no Perfil:** Botão "Agendar pelo WhatsApp" na página pública do profissional (`/p/[slug]`), que já abre a conversa com o código `AGENDAJA <code>` pré-preenchido.

> [!NOTE]
> **Sobre o Túnel Cloudflare:** O túnel atual usa a URL temporária `trycloudflare.com`. Quando você registrar seu domínio próprio definitivo (ex.: `agendaja.com.br`), configure o túnel nomeado permanente conforme o guia em [Planejamento/LEIA-ME-URGENTE-TUNEL-FIXO.md](file:///home/anthoni/Coding/AgendaJ%C3%81/Planejamento/LEIA-ME-URGENTE-TUNEL-FIXO.md).

---

## 5. Painel do Profissional (Melhoria Recente)

- [x] **Card Prioritário de Reservas Pendentes:**
  - Adicionado componente de destaque no topo da página inicial do painel (`/painel`).
  - Todas as reservas pendentes de aprovação (de qualquer data futura) aparecem com destaque imediato, permitindo ao profissional aprovar ou recusar com 1 clique diretamente na tela inicial, sem precisar navegar dia a dia no calendário.

---

## 🚨 AS ÚNICAS 3 AÇÕES PENDENTES QUE DEPENDEM DE VOCÊ:

---

### 💳 Ação 1: Registrar Webhook no Stripe (Para Cobrança do SaaS)

As páginas exigidas pelo Stripe estão publicadas (`/#precos`, `/termos`, `/privacidade`, `/reembolso`, `/contato`), mas o Stripe precisa avisar o sistema quando uma assinatura for paga.

1. Acesse o [Dashboard da Stripe](https://dashboard.stripe.com) ➔ **Desenvolvedores** ➔ **Webhooks**.
2. Clique em **Adicionar endpoint** e preencha:
   - **URL do endpoint:** `https://agendaja-three.vercel.app/api/webhooks/stripe`
   - **Eventos a ouvir:**
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_succeeded`
     - `invoice.payment_failed`
3. Clique em **Adicionar endpoint**.
4. Na página do webhook criado, clique em **Revelar** no campo *Segredo de assinatura* e copie o código (`whsec_...`).
5. No painel da Vercel (**Settings ➔ Environment Variables**):
   - Edite a variável `STRIPE_WEBHOOK_SECRET` e cole o código `whsec_...`.
   - Faça um **Redeploy** na aba **Deployments** (ou aguarde o próximo push).

---

### 🛡️ Ação 2: Adicionar Domínio no Cloudflare Turnstile (Anti-Bot)

Para garantir que o captcha invisível aprove reservas feitas na URL de produção da Vercel:

1. Acesse o painel da [Cloudflare](https://dash.cloudflare.com) ➔ **Turnstile**.
2. Clique no seu widget existente ➔ **Settings** (Configurações).
3. Na lista de domínios permitidos, adicione:
   ```text
   agendaja-three.vercel.app
   ```
4. Salve as alterações.

---

### 📧 Ação 3: Validar Domínio Próprio no Resend (E-mails Externos)

A API Key do Resend já está no código. Em ambiente de produção, o Resend exige um domínio autenticado para enviar e-mails a clientes finais (fora da conta de desenvolvedor):

1. Acesse [resend.com/domains](https://resend.com/domains) ➔ **Add Domain**.
2. Digite seu domínio ou subdomínio (ex.: `agendaja.com.br` ou `notificacoes.agendaja.com.br`).
3. Adicione os 3 registros DNS gerados (`TXT` SPF, `TXT` DKIM e `MX`) no painel do seu provedor de domínio (Cloudflare, Registro.br, etc.).
4. Clique em **Verify DNS Records** até ficar verde (**Verified**).
5. No painel da Vercel (**Settings ➔ Environment Variables**), atualize a variável:
   ```ini
   RESEND_FROM_EMAIL=AgendaJá <contato@seudominio.com.br>
   ```

---

## 🧪 Roteiro de Verificação Completa (Smoke Test)

Com as 3 etapas acima concluídas:

1. **Teste de Cadastro & Login:**
   - Acesse `https://agendaja-three.vercel.app/cadastro`.
   - Crie uma conta ou faça login com uma existente.
2. **Teste da Assinatura Stripe:**
   - No painel, vá em **Assinatura** ➔ clique em **Assinar Plano**.
   - No Checkout seguro da Stripe, conclua a assinatura e confirme se o webhook atualizou o status para **Ativo**.
3. **Teste do WhatsApp:**
   - Abra o perfil público de agendamento (`https://agendaja-three.vercel.app/p/seunome`).
   - Clique em **Agendar pelo WhatsApp** ou envie uma mensagem com o código do profissional.
   - Conclua o agendamento informando serviços, data, horário e nome.
   - Abra o painel em `https://agendaja-three.vercel.app/painel` e veja a reserva aparecer no card **Reservas Pendentes de Confirmação** no topo da tela.
   - Clique em **Aprovar** e verifique a confirmação em tempo real!
