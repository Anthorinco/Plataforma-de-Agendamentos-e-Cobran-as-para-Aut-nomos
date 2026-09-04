# Guia de Ações do Usuário para Entrada em Produção (Atualizado)

> **Propósito deste documento:** Este é o manual consolidado e atualizado com o status real de cada serviço externo do **AgendaJá**. 
> 
> Ele documenta tudo o que **já foi configurado, testado e validado**, bem como as poucas ações finais que dependem de acesso aos seus painéis e do seu celular.

---

## 🧭 Quadro Geral de Status

| Módulo / Serviço | Status Real | O que foi Feito & Testado | O que Falta Fazer |
| :--- | :---: | :--- | :--- |
| **1. Banco de Dados (Neon)** | ✅ **CONCLUÍDO** | Migrações, constraints de sobreposição, pooler e `DIRECT_URL` validados. | Nenhuma ação necessária. |
| **2. Autenticação (Clerk)** | ✅ **CONCLUÍDO** | Instância de Produção (`pk_live_...`), auto-proxy `/__clerk` ativo (HTTP 200). | Login social Google (opcional). |
| **3. Hospedagem (Vercel)** | ✅ **CONCLUÍDO** | Deploy ativo em `https://agendaja-three.vercel.app`, Node 24.x, Cron ativo. | Nenhuma ação necessária. |
| **4. WhatsApp (Evolution / VPS)** | 🟢 **BLINDADO & ATIVO** | Docker, Postgres, Redis rodando; porta 8080 fechada; túnel HTTPS ativo. | Escanear QR Code e ligar bot na Vercel. |
| **5. Pagamentos (Stripe)** | 🟡 **QUASE PRONTO** | Página de preços `#precos`, Termos, Privacidade e Reembolso no ar. | Registrar Webhook no painel da Stripe. |
| **6. Anti-Bot (Turnstile)** | 🟡 **QUASE PRONTO** | Componente e chaves de validação ativas no código. | Adicionar domínio no painel Cloudflare. |
| **7. E-mails (Resend)** | 🟡 **PENDENTE DOMÍNIO** | Chave de API integrada no código. | Validar domínio próprio no Resend. |

---

## 1. Banco de Dados Neon (PostgreSQL)

- [x] **Migrações e Modelagem:** 7 migrações aplicadas, extensões (`btree_gist`), triggers de imutabilidade e proteção contra sobreposição ativas.
- [x] **Variáveis de Conexão:** 
  - `DATABASE_URL`: Conexão com pooler (porta 5432) validada para consultas em alta escala.
  - `DIRECT_URL`: Conexão direta validada para o Prisma executar DDL com segurança.
- [x] **Backups:** Retenção contínua (Point-in-Time Restore) habilitada nativamente pela Neon.

> **Status:** 100% Concluído e verificado.

---

## 2. Autenticação com Clerk

- [x] **Ambiente de Produção Ativo:** Instância de produção configurada com as chaves oficiais:
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_Y2xlcmsuYWdlbmRhamEtdGhyZWUudmVyY2VsLmFwcCQ`
  - `CLERK_SECRET_KEY=sk_live_...`
- [x] **Auto-Proxy no Next.js:** Rota `/__clerk/:path*` configurada em `src/proxy.ts` respondendo com `HTTP 200` diretamente na URL da Vercel.
- [x] **Rotas de Roteamento:** `/entrar`, `/cadastro`, `/painel` e `/painel/perfil` integradas.
- [x] **E-mails de Autenticação:** Códigos de verificação e links de acesso funcionando pela infraestrutura compartilhada do Clerk.
- [ ] *(Opcional / Futuro)* **Google OAuth:** Ativar login social com Google quando finalizar a tela de consentimento no Google Cloud Console.

> **Status:** 100% Operacional para login e cadastro por e-mail e código.

---

## 3. Hospedagem e Deploy na Vercel

- [x] **Deploy de Produção:** Aplicação no ar e rápida em **`https://agendaja-three.vercel.app`**.
- [x] **Node.js 24.x:** Configurado nas opções do projeto.
- [x] **Variáveis de Ambiente:** Todas as variáveis de banco, autenticação e integrações cadastradas.
- [x] **Cron Jobs de Automação:** Rota `/api/cron/lembretes` agendada diariamente via `vercel.json` e ativa na Vercel com segredo `CRON_SECRET`.
- [x] **Resolução Dinâmica de URL:** Código ajustado para reconhecer automaticamente a URL de produção e previews da Vercel.

> **Status:** 100% Concluído e verificado.

---

## 4. WhatsApp com Evolution API na VPS (Auditado e Blindado)

Conectamos diretamente à sua VPS (`134.65.226.153`) via SSH e executamos as seguintes melhorias:

- [x] **Docker e Docker Compose:** Verificados. Três contêineres em execução contínua:
  - `evolution_api` (Evolution API v2.3.7)
  - `evolution_postgres` (Banco de dados interno da Evolution)
  - `evolution_redis` (Cache da Evolution)
- [x] **Blindagem de Segurança de Rede:** 
  - A porta `8080` foi amarrada localmente a `127.0.0.1:8080:8080` no `docker-compose.yml`. 
  - Nenhuma conexão externa desprotegida tem acesso direto à porta 8080 pela internet.
- [x] **Configurações de Produção:**
  - Interfaces administrativas desativadas (`SWAGGER_ENABLED=false` e `MANAGER_ENABLED=false`).
  - `SERVER_URL` fixada para o domínio seguro HTTPS.
- [x] **Cloudflare Tunnel Ativo:**
  - URL HTTPS segura: **`https://skill-uses-leads-label.trycloudflare.com`** (respondendo `HTTP 200`).
- [x] **Instância do Robô:** Instância `agendaja` criada e pronta para pareamento.

### 📱 Ações que você precisa fazer agora:
1. **Conectar seu WhatsApp via QR Code:**
   - Acesse: `https://agendaja-three.vercel.app/painel/integracoes`
   - Abra o WhatsApp no seu smartphone ➔ **Aparelhos Conectados** ➔ **Conectar um aparelho**.
   - Aponte a câmera para o QR Code exibido na tela para conectar a instância `agendaja`.
2. **Ativar o Robô na Vercel:**
   - No painel da Vercel (**Settings ➔ Environment Variables**), edite a variável:
     ```ini
     WHATSAPP_BOT_ENABLED=true
     ```
   - Vá em **Deployments** e faça um **Redeploy**.

---

## 5. Pagamentos e Assinaturas com Stripe

- [x] **Adequação às Exigências do Stripe (*"Viewable and Not Password-Protected"*):**
  - **Preços e Planos:** Seção dedicada pública criada em `https://agendaja-three.vercel.app/#precos` com destaque para o **AgendaJá Pro (R$ 29,90/mês)**, sem fidelidade e com garantia de 7 dias.
  - **Termos de Uso:** Publicado em `https://agendaja-three.vercel.app/termos` (HTTP 200).
  - **Política de Privacidade (LGPD):** Publicada em `https://agendaja-three.vercel.app/privacidade` (HTTP 200).
  - **Política de Cancelamento e Reembolso:** Publicada em `https://agendaja-three.vercel.app/reembolso` (HTTP 200).
  - **Fale Conosco e Suporte:** Publicado em `https://agendaja-three.vercel.app/contato` (HTTP 200).
- [x] **ID do Plano:** `STRIPE_PLANO_MENSAL_PRICE_ID=price_1UAKky1jkzLpTHoH0jv3pvIF`.

### 💳 Ações que você precisa fazer agora:
1. Acesse o [Dashboard da Stripe](https://dashboard.stripe.com) ➔ **Desenvolvedores** ➔ **Webhooks**.
2. Clique em **Adicionar endpoint** e preencha:
   - **URL do endpoint:** `https://agendaja-three.vercel.app/api/webhooks/stripe`
   - **Eventos:** Marque `checkout.session.completed`, `customer.subscription.*`, `invoice.payment_succeeded` e `invoice.payment_failed`.
3. Clique em **Adicionar endpoint**, clique em **Revelar** no *Segredo de assinatura* e copie o código `whsec_...`.
4. No painel da Vercel (**Settings ➔ Environment Variables**), edite a variável `STRIPE_WEBHOOK_SECRET`, cole o valor real e faça um **Redeploy**.
5. No painel da Stripe, solicite a verificação da conta informando a URL `https://agendaja-three.vercel.app`.

---

## 6. Proteção de Entradas com Cloudflare Turnstile

- [x] **Código Integrado:** O componente Turnstile está integrado nos formulários públicos de agendamento.
- [x] **Chaves Configuradas:** `NEXT_PUBLIC_TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` cadastradas.

### 🛡️ Ação que você precisa fazer agora:
1. Acesse o painel da [Cloudflare](https://dash.cloudflare.com) ➔ **Turnstile**.
2. Clique no seu widget existente ➔ **Settings** (Configurações).
3. Na lista de domínios permitidos, adicione:
   ```text
   agendaja-three.vercel.app
   ```
4. Salve para garantir que o captcha invisível aprove reservas feitas na URL da Vercel.

---

## 7. E-mails Transacionais com Resend (Domínio Próprio)

- [x] **Chave de API:** `RESEND_API_KEY` cadastrada no projeto.
- [!] **Regra de Produção:** Em produção, a Resend **não permite envio de `@resend.dev` para e-mails de clientes externos** (apenas para o e-mail do dono da conta).

### 📧 Ação necessária para envio de e-mails em produção:
1. Acesse [resend.com/domains](https://resend.com/domains) ➔ **Add Domain**.
2. Digite seu domínio ou subdomínio (ex.: `agendaja.com.br` ou `notificacoes.agendaja.com.br`).
3. Adicione os 3 registros DNS (`TXT` SPF, `TXT` DKIM, `MX`) no seu gerenciador de DNS (Cloudflare, Registro.br, etc.).
4. Clique em **Verify DNS Records** até ficar com status verde (**Verified**).
5. No painel da Vercel, atualize a variável:
   ```ini
   RESEND_FROM_EMAIL=AgendaJá <contato@seudominio.com.br>
   ```

---

## 🧪 Roteiro de Teste Prático (Smoke Test)

Depois de concluir as ações acima, execute o teste de ponta a ponta:

1. **Teste de Cadastro & Login:**
   - Acesse `https://agendaja-three.vercel.app/cadastro`.
   - Crie uma conta de teste e acerte as etapas iniciais até o painel.
2. **Teste do WhatsApp:**
   - No painel, vá em **Integrações** e confirme o status **Conectado**.
   - Faça uma reserva em um perfil público (`/p/seunome`) e confirme o envio da mensagem de confirmação no WhatsApp.
3. **Teste da Assinatura Stripe:**
   - No painel, vá em **Assinatura** ➔ clique em **Assinar Plano**.
   - No Checkout seguro da Stripe, insira um cartão de teste (ou cartão real se a conta estiver ativa) e confirme se o webhook atualizou o status para **Ativo**.
