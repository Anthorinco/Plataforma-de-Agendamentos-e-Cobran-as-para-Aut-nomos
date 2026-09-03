# Guia de Ações do Usuário para Entrada em Produção

> **Propósito deste documento:** Este é o manual definitivo e prático de tudo o que **VOCÊ** precisa configurar externamente para colocar a plataforma no ar com segurança.
> 
> **Status do código:** Toda a lógica de negócios, banco de dados (migrações, triggers, histórico imutável e proteção contra sobreposição), autenticação, testes e páginas públicas e privadas estão **100% implementados e validados no código**. As etapas abaixo dependem exclusivamente de acessos a painéis, chaves reais e infraestrutura externa sua.

---

## Índice das Etapas

1. [Banco de Dados Neon (PostgreSQL)](#1-banco-de-dados-neon-postgresql)
2. [Autenticação com Clerk](#2-autenticação-com-clerk)
3. [Pagamentos e Assinaturas com Stripe](#3-pagamentos-e-assinaturas-com-stripe)
4. [E-mails Transacionais com Resend (Domínio Próprio)](#4-e-mails-transacionais-com-resend-domínio-próprio)
5. [WhatsApp com Evolution API na VPS](#5-whatsapp-com-evolution-api-na-vps)
6. [Hospedagem e Deploy na Vercel](#6-hospedagem-e-deploy-na-vercel)
7. [Proteção de Entradas com Cloudflare Turnstile](#7-proteção-de-entradas-com-cloudflare-turnstile)
8. [Checklist Geral de Liberação](#8-checklist-geral-de-liberação)

---

## 1. Banco de Dados Neon (PostgreSQL)

O banco Neon já recebeu todas as 7 migrações, as extensões (`btree_gist`), triggers de imutabilidade e constraints de sobreposição. O que você precisa garantir no painel do Neon:

### Ações necessárias:
- [ ] **Acessar o console do Neon:** Entre em [neon.tech](https://neon.tech) e selecione o projeto da plataforma.
- [ ] **Habilitar Backups Automáticos:** Na aba **Backups / Point-in-Time Restore**, confirme que a retenção de dados e histórico de snapshots está ativada.
- [ ] **Copiar as variáveis de conexão:**
  - `DATABASE_URL`: URL com pooler ativado (porta `5432` com sufixo `-pooler`).
  - `DIRECT_URL`: URL de conexão direta ao banco (sem pooler, necessária para o Prisma rodar migrações DDL com segurança). CHECKED

---

## 2. Autenticação com Clerk

O Clerk gerencia login, cadastro e sessões dos profissionais.

### Ações necessárias:
- [ ] **Acessar o painel:** Entre em [dashboard.clerk.com](https://dashboard.clerk.com).
- [ ] **Trocar para o ambiente de Produção:** Se estiver usando instância de desenvolvimento (`.accounts.dev`), selecione ou crie a instância de produção.
- [ ] **Configurar URLs de Roteamento:**
  - Sign-in URL: `/entrar`
  - Sign-up URL: `/cadastro`
  - After sign-in / redirect URL: `/painel`
  - After sign-up URL: `/painel/perfil`
- [ ] **Copiar as chaves:**
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`: Chave pública que começa com `pk_live_...` (ou `pk_test_...` para testes).
  - `CLERK_SECRET_KEY`: Chave privada secreta que começa com `sk_live_...` (ou `sk_test_...`).
- [ ] *(Opcional / Recomendado)* **Domínio Customizado no Clerk:** Na seção **Domains**, você pode configurar um CNAME no seu DNS (ex.: `auth.seudominio.com.br`) para evitar cookies de terceiros em navegadores com restrições rígidas (Safari). CHECKED mas o login com google ainda nao aplicado devido a complicacoes com o google cloud console

---

## 3. Pagamentos e Assinaturas com Stripe

O Stripe cobra a assinatura mensal dos profissionais que utilizam o AgendaJá.

### Ações necessárias:
- [ ] **Acessar o painel:** Entre em [dashboard.stripe.com](https://dashboard.stripe.com).
- [ ] **Criar o Produto da Assinatura:**
  - Vá em **Catálogo de Produtos** -> **Adicionar produto**.
  - Nome: `AgendaJá Pro` (ou plano profissional).
  - Preço: Defina o valor mensal recorrente (ex.: R$ 49,90/mês).
  - Copie o **ID do Preço** (começa com `price_...`).
- [ ] **Configurar o Webhook do Stripe:**
  - Vá em **Desenvolvedores** -> **Webhooks** -> **Adicionar endpoint**.
  - URL do Endpoint: `https://seu-dominio.com.br/api/webhooks/stripe`
  - Eventos a escutar:
    - `checkout.session.completed`
    - `customer.subscription.created`
    - `customer.subscription.updated`
    - `customer.subscription.deleted`
    - `invoice.payment_succeeded`
    - `invoice.payment_failed`
  - Ao salvar, revele e copie o **Segredo de Assinatura do Webhook** (`STRIPE_WEBHOOK_SECRET`, que começa com `whsec_...`).
- [ ] **Copiar a chave secreta:**
  - `STRIPE_SECRET_KEY`: Chave restrita ou chave secreta que começa com `sk_live_...` (ou `sk_test_...`).

---

## 4. E-mails Transacionais com Resend (Domínio Próprio)

> [!CRITICAL]
> O código do AgendaJá **rejeita envios em produção usando remetente `@resend.dev`** para proteger a entregabilidade e evitar que e-mails caiam no lixo eletrônico. É obrigatório configurar um domínio próprio.

### Ações necessárias:
- [ ] **Acessar o Resend:** Entre em [resend.com](https://resend.com).
- [ ] **Adicionar seu Domínio:**
  - Vá em **Domains** -> **Add Domain**.
  - Insira seu domínio ou subdomínio (ex.: `agendaja.com.br` ou `notificacoes.agendaja.com.br`).
- [ ] **Adicionar os Registros no seu Provedor de DNS (ex.: Cloudflare, Registro.br, GoDaddy):**
  - O Resend fornecerá 3 registros:
    - `TXT` (SPF)
    - `TXT` (DKIM)
    - `MX` (ou CNAME para validação de retorno)
  - Insira esses registros na zona de DNS do seu domínio.
- [ ] **Aguardar Verificação:** Clique em **Verify DNS Records** até que o status fique verde (**Verified**).
- [ ] **Configurar o remetente no `.env` de produção:**
  - `RESEND_FROM_EMAIL`: Use um e-mail do seu domínio verificado (ex.: `AgendaJá <contato@agendaja.com.br>`).
  - `RESEND_API_KEY`: Chave de API gerada no painel do Resend (`re_...`).
- [ ] **Testar Envio Real:** Envie um agendamento de teste e confirme o recebimento na Caixa de Entrada (Gmail e Outlook).

---

## 5. WhatsApp com Evolution API na VPS

A Evolution API conecta o WhatsApp do profissional para envio de confirmações e lembretes aos clientes.

### Ações necessárias na VPS:
- [ ] **Instalação do Docker na VPS:**
  - Instale o Docker e o Docker Compose na sua VPS Linux (ex.: Hetzner, DigitalOcean, AWS). ACHO QUE JÁ INSTALEI VERIFIQUE
- [ ] **Fixar Versão da Imagem:**
  - No `docker-compose.yml` da Evolution na VPS, fixe a versão estável oficial (ex.: `atendai/evolution-api:v2.1.2`). VOCE JÁ TEM O ACESSO AO MEU VPS VERIFIQUE E CORRIJA O QUE PRECISAR
- [ ] **Segurança de Rede da VPS:**
  - Mantenha a porta da Evolution amarrada a `127.0.0.1:8080` (não deixe a porta aberta publicamente para a internet).
  - Use **Cloudflare Tunnel** (Named Tunnel) para expor a URL da Evolution com HTTPS seguro (ex.: `https://whatsapp-api.seudominio.com.br`).
  - Desative Swagger (`SWAGGER_ENABLED=false`) e Manager (`MANAGER_ENABLED=false`) em produção.
- [ ] **Gerar Segredos Fortes:**
  - `AUTHENTICATION_API_KEY`: Gere uma chave aleatória de 32+ caracteres para ser a chave mestra da Evolution.
- [ ] **Configurar Variáveis no AgendaJá:**
  - `EVOLUTION_API_URL`: A URL segura da sua Evolution (ex.: `https://whatsapp-api.seudominio.com.br`).
  - `EVOLUTION_API_KEY`: A chave mestra configurada na VPS.
  - `EVOLUTION_WEBHOOK_PUBLIC_URL`: A URL do webhook da sua aplicação que a Evolution vai chamar (ex.: `https://seu-dominio.com.br/api/webhooks/whatsapp`).
  - `WHATSAPP_BOT_ENABLED`: Mude para `true` para ligar o processador de mensagens.
- [ ] **Homologação com Número de Teste:**
  - Acesse o painel do profissional em `/painel/integracoes`.
  - Conecte um aparelho de teste via QR Code.
  - Envie mensagens e valide a recepção do agendamento e ignore conversas particulares sem o código de ativação.
  - Acompanhe a estabilidade por 48 horas.

---

## 6. Hospedagem e Deploy na Vercel

A Vercel é a plataforma recomendada para rodar a aplicação Next.js com funções serverless de baixa latência.

### Ações necessárias na Vercel:
- [ ] **Importar o Projeto:** Conecte o repositório GitHub na [Vercel](https://vercel.com).
- [ ] **Configurar Versão do Node.js:**
  - Vá em **Project Settings** -> **General** -> **Node.js Version**.
  - Selecione **24.x** (já alinhado com o `package.json`).
- [ ] **Cadastrar as Variáveis de Ambiente (Environment Variables):**
  Adicione todas as chaves abaixo para o ambiente **Production**:
  ```ini
  # Banco de Dados Neon
  DATABASE_URL="postgresql://..."
  DIRECT_URL="postgresql://..."

  # Clerk
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_live_..."
  CLERK_SECRET_KEY="sk_live_..."
  NEXT_PUBLIC_CLERK_SIGN_IN_URL="/entrar"
  NEXT_PUBLIC_CLERK_SIGN_UP_URL="/cadastro"
  NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL="/painel"
  NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL="/painel/perfil"

  # Stripe
  STRIPE_SECRET_KEY="sk_live_..."
  STRIPE_WEBHOOK_SECRET="whsec_..."
  STRIPE_PLANO_MENSAL_PRICE_ID="price_..."

  # Resend
  RESEND_API_KEY="re_..."
  RESEND_FROM_EMAIL="AgendaJá <contato@seudominio.com.br>"
  SUPPORT_EMAIL="suporte@seudominio.com.br"
  RESEND_SIMULATION_ENABLED="false"

  # Evolution WhatsApp
  EVOLUTION_API_URL="https://whatsapp-api.seudominio.com.br"
  EVOLUTION_API_KEY="sua_chave_mestra_vps"
  EVOLUTION_WEBHOOK_PUBLIC_URL="https://seudominio.com.br/api/webhooks/whatsapp"
  WHATSAPP_BOT_ENABLED="true"
  WHATSAPP_SIMULATION_ENABLED="false"
  WHATSAPP_MAX_INSTANCES="10"

  # Segurança & Cron
  CRON_SECRET="gere_um_token_aleatorio_seguro_aqui_com_64_caracteres"
  ORIGEM_CANONICA_APP="https://seudominio.com.br"
  NEXT_PUBLIC_APP_URL="https://seudominio.com.br"

  # Cloudflare Turnstile
  NEXT_PUBLIC_TURNSTILE_SITE_KEY="0x4AAAAAA..."
  TURNSTILE_SECRET_KEY="0x4AAAAAA..."
  ```
- [ ] **Configurar o Cron de Lembretes Automáticos:**
  - O arquivo `vercel.json` na raiz já contém a regra do cron diário para `/api/cron/lembretes`.
  - Confirme na aba **Settings** -> **Cron Jobs** da Vercel que o job está agendado e ativo.
CHECKED CRON JÁ ENABLED E PROJETO JÁ HOSPEDADO NA VERCEL
---

## 7. Proteção de Entradas com Cloudflare Turnstile

O Turnstile protege o fluxo de agendamento público contra bots e ataques automatizados sem incomodar o cliente com captchas visuais difíceis.

### Ações necessárias:
- [ ] **Acessar Cloudflare:** Entre no painel da Cloudflare e vá em **Turnstile**.
- [ ] **Adicionar Site:**
  - Nome do site: `AgendaJá`
  - Domínio: Insira seu domínio (ex.: `seudominio.com.br` e `localhost` para testes locais).
  - Modo do Widget: Selecione **Managed** (Recomendado).
- [ ] **Copiar as Chaves:**
  - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: Chave do site (pública).
  - `TURNSTILE_SECRET_KEY`: Chave secreta.

---

## 8. Checklist Geral de Liberação

Antes de divulgar a plataforma para os primeiros profissionais pagantes, marque cada item abaixo:

- [ ] Todas as variáveis de ambiente cadastradas na Vercel em modo **Production**.
- [ ] Deploy na Vercel finalizado com status verde (Ready).
- [ ] Domínio próprio com certificado SSL ativo (`https://seudominio.com.br`).
- [ ] Domínio de e-mail verificado no Resend (status "Verified") e teste de lembrete recebido na caixa de entrada.
- [ ] Conta Stripe em modo Live com produto e webhook criados; teste de assinatura realizado.
- [ ] Evolution API rodando com HTTPS via Cloudflare Tunnel na VPS e teste de leitura de QR Code concluído.
- [ ] Cron job `/api/cron/lembretes` testado com o `CRON_SECRET`.
- [ ] Teste do fluxo completo de cliente: escolher serviço, selecionar horário, preencher dados, pagar sinal e receber confirmação no WhatsApp e E-mail.
- [ ] Transição da CSP: Após 48h monitorando o console em produção sem alertas, alterar a linha do CSP no middleware para modo restritivo obrigatório (`reportOnly: false`).
