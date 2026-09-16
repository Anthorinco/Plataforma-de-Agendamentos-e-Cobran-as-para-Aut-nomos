# Guia de Produção — Ações do Usuário (Painéis Web)

> **Para quem é este guia:** Este manual foi feito exclusivamente para você, dono do SaaS.  
> Ele contém o passo a passo exato de **onde clicar e o que preencher** nos painéis web dos serviços externos (Registro.br, Cloudflare, Stripe e Resend), sem necessidade de rodar comandos técnicos no terminal.

---

## 📌 Checklist Rápido de Ações

- [ ] **Passo 1:** Registrar domínio próprio no Registro.br (ex.: `useagendaja.com.br`)
- [ ] **Passo 2:** Conectar o domínio na Cloudflare e fixar a rota do WhatsApp
- [ ] **Passo 3:** Ativar pagamentos reais no Stripe e ligar o Portal do Cliente
- [ ] **Passo 4:** Validar o domínio no Resend para liberar e-mails de lembrete
- [ ] **Passo 5:** Autorizar o domínio no Cloudflare Turnstile (Anti-Bot)
- [ ] **Passo 6:** Fazer o teste de agendamento e assinatura real

---

## Passo 1: Registrar Domínio Próprio no Registro.br

Ter um domínio próprio é indispensável para validar e-mails no Resend, fixar o túnel da VPS na Cloudflare e passar confiança profissional aos seus clientes.

1. Acesse **[registro.br](https://registro.br)**.
2. Digite o domínio desejado (recomendados: **`useagendaja.com.br`** ou **`agendajaapp.com.br`**).
3. Clique em **Registrar** (custo: R$ 40 por 1 ano).
4. Crie sua conta com seu CPF/CNPJ e conclua o pagamento via Pix ou Cartão.
5. Assim que confirmado, o domínio estará pronto para uso na sua conta.

---

## Passo 2: Configurar Domínio e Túnel na Cloudflare

A Cloudflare fornecerá proteção DDoS gratuita, SSL e manterá a rota da Evolution API (WhatsApp) sempre conectada com a VPS.

### A. Adicionar o Domínio na Cloudflare:
1. Acesse o painel da **[Cloudflare](https://dash.cloudflare.com)**.
2. Clique em **Adicionar um site** (Add a site).
3. Digite o domínio registrado (ex.: `useagendaja.com.br`).
4. Selecione o plano **Free** (R$ 0) e clique em **Continuar**.
5. A Cloudflare exibirá **2 Servidores de Nome (Nameservers)** (exemplo: `ana.ns.cloudflare.com` e `bob.ns.cloudflare.com`).
6. No painel do **Registro.br**:
   - Clique no seu domínio cadastrado.
   - Na seção **DNS**, clique em **Alterar Servidores DNS**.
   - Cole os dois servidores informados pela Cloudflare e clique em **Salvar dados**.
   - *A propagação leva entre 15 minutos e poucas horas.*

### B. Finalizar a Rota Permanente do WhatsApp no Cloudflare Zero Trust:
*(A sua VPS já está conectada à sua conta da Cloudflare aguardando apenas este passo)*

1. No menu lateral da Cloudflare, clique em **Zero Trust** (ou acesse **[one.dash.cloudflare.com](https://one.dash.cloudflare.com)**).
2. Vá em **Networks** ➔ **Tunnels**.
3. Clique no túnel criado (`evolution-whatsapp`) e depois em **Configure**.
4. Abra a aba **Public Hostnames** e clique em **Add a public hostname**:
   - **Subdomain:** `whatsapp-api`
   - **Domain:** selecione seu domínio na lista (ex.: `useagendaja.com.br`)
   - **Path:** *(deixe em branco)*
   - **Type:** selecione `HTTP`
   - **URL:** digite `localhost:8080`
5. Clique em **Save hostname**.
6. Pronto! Sua API da Evolution estará acessível em `https://whatsapp-api.useagendaja.com.br`.

---

## Passo 3: Ativar Pagamentos Reais na Stripe

Para oferecer R$ 39,90 por mês ou R$ 358,80 por ano aos novos assinantes:

### A. Ativar a Conta de Produção (Modo Real):
1. Acesse **[dashboard.stripe.com](https://dashboard.stripe.com)**.
2. Desmarque a chave **Modo de teste** (Test mode) no topo da tela para entrar no modo **Produção (Live)**.
3. Se a conta ainda não estiver ativada, clique em **Ativar pagamentos** e preencha:
   - Seus dados de pessoa física ou jurídica (CPF ou CNPJ).
   - Dados da conta bancária brasileira onde você receberá os repasses.
   - Nome comercial no extrato: `AGENDAJA` ou `AGENDAJA SAAS`.

### B. Criar os dois preços no mesmo produto:
1. No menu lateral, abra **Catálogo de produtos** (Product catalog). Se já existir o produto da assinatura, abra-o; caso contrário, clique em **Adicionar produto**.
2. Para um produto novo, use o nome `AgendaJá - Assinatura`.
3. **Descrição:** `Acesso completo à plataforma de agendamentos e automação de cobranças.`
4. **Primeiro preço:** `39,90`, moeda `BRL`, recorrência `Mensal`.
5. Salve o preço mensal no produto e copie o ID (`price_...`).
6. No mesmo produto, clique em **Adicionar preço**: `358,80`, moeda `BRL`, recorrência `Anual`. Copie o segundo ID (`price_...`).
7. Se já existir o preço antigo de R$ 29,99, mantenha-o para assinaturas existentes; não altere contratos automaticamente.

### C. Ativar o Portal do Cliente (Essencial):
> [!IMPORTANT]
> Sem este passo, o botão *"Gerenciar cartão / Faturas"* dará erro para os assinantes.
1. No menu superior, clique na engrenagem ⚙️ **Configurações** (Settings).
2. Vá em **Faturamento** (Billing) ➔ **Portal do cliente** (Customer portal).
3. Clique em **Ativar** (ou salve as opções padrões).
4. Marque para permitir que os clientes atualizem formas de pagamento e cancelem assinaturas.
5. Se quiser permitir a troca de ciclo a assinantes existentes, habilite a atualização de assinatura e selecione os dois preços novos do mesmo produto. Revise como a Stripe calcula a cobrança ao trocar entre mês e ano.
6. Clique em **Salvar alterações**.

### D. Cadastrar o Webhook de Notificações:
1. No menu lateral, clique em **Desenvolvedores** (Developers) ➔ **Webhooks**.
2. Clique em **Adicionar endpoint**:
   - **URL do endpoint:** `https://agendaja-three.vercel.app/api/webhooks/stripe`
   - **Eventos a ouvir:** Selecione os 6 eventos abaixo:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.paid`
     - `invoice.payment_failed`
3. Clique em **Adicionar endpoint**.
4. Na página do webhook criado, localize o campo **Segredo de assinatura** e clique em **Revelar**. Copie o código gerado (`whsec_...`).

---

## Passo 4: Validar Envio de E-mails no Resend

O Resend envia os lembretes automáticos diários para os clientes dos autônomos.

1. Acesse **[resend.com](https://resend.com)** e entre na sua conta.
2. No menu lateral, clique em **Domains** ➔ **Add Domain**.
3. Digite o seu domínio (ex.: `useagendaja.com.br`) e selecione a região **São Paulo (sa-east-1)** ou Global.
4. O Resend exibirá uma tabela com **3 registros DNS**:
   - `TXT` (SPF)
   - `TXT` (DKIM)
   - `MX` (Feedback)
5. Abra o painel da **Cloudflare** no seu domínio ➔ vá em **DNS** ➔ **Records** ➔ **Add record**.
6. Copie os tipos, nomes e valores exatamente como informados pelo Resend e salve os 3 registros.
7. Volte ao painel do Resend e clique em **Verify DNS Records**.
8. Assim que o status mudar para **Verified** (Verde), a validação está pronta!

---

## Passo 5: Autorizar o Domínio no Cloudflare Turnstile (Anti-Bot)

Para que o captcha invisível de proteção nunca bloqueie clientes legítimos:

1. No painel da **Cloudflare**, vá em **Turnstile**.
2. Clique no seu widget existente ➔ **Settings**.
3. No campo **Domains**, certifique-se de que estão cadastrados:
   - `agendaja-three.vercel.app`
   - O seu domínio próprio (ex.: `useagendaja.com.br`)
4. Clique em **Save**.

---

## Passo 6: Atualizar Variáveis na Vercel e Fazer Deploy

Com todos os códigos e chaves coletados nas etapas anteriores:

1. Acesse **[vercel.com](https://vercel.com)** ➔ abra seu projeto **agendaja**.
2. Vá na aba **Settings** ➔ **Environment Variables**.
3. Edite (ou adicione) as variáveis com os valores reais de produção:
   - `STRIPE_SECRET_KEY` = `sk_live_...` (copiado do Stripe)
   - `STRIPE_PLANO_MENSAL_NOVO_PRICE_ID` = `price_...` (R$ 39,90 por mês, modo Live)
   - `STRIPE_PLANO_ANUAL_PRICE_ID` = `price_...` (R$ 358,80 por ano, modo Live)
   - `STRIPE_PLANO_MENSAL_PRICE_ID` = `price_...` (preço antigo, se houver assinantes existentes)
   - `STRIPE_WEBHOOK_SECRET` = `whsec_...` (copiado do webhook no Stripe)
   - `EVOLUTION_API_URL` = `https://whatsapp-api.seudominio.com.br` (seu subdomínio do túnel)
   - `EVOLUTION_API_HOST_PERMITIDO` = `whatsapp-api.seudominio.com.br`
   - `RESEND_FROM_EMAIL` = `AgendaJá <contato@seudominio.com.br>`
   - `SUPPORT_EMAIL` = endereço que receberá denúncias de avaliações
   - `RESEND_SIMULATION_ENABLED` = `false` (simulação só funciona em desenvolvimento)
4. Vá na aba **Deployments**, clique no menu de três pontinhos `...` no deploy mais recente e selecione **Redeploy**.

---

## 🧪 Roteiro de Teste Real de Ponta a Ponta

Assim que o Redeploy finalizar, faça este teste rápido para verificar os fluxos principais no ambiente publicado:

1. **Cadastro do Profissional:**
   - Acesse `https://agendaja-three.vercel.app/cadastro` e crie uma conta.
   - Preencha o perfil em `/painel/perfil` com seu WhatsApp e crie seu primeiro serviço em `/painel/servicos`.
2. **Assinatura do SaaS:**
   - Acesse `/painel/assinatura` e escolha **Assinar mensal** ou **Assinar anual**. Confira o total e a periodicidade no checkout.
   - Complete o pagamento no Stripe com um cartão real e aguarde o webhook ativar o status **Plano ativo** no painel.
   - Clique em **Gerenciar assinatura** para conferir se o Portal do Cliente abre.
3. **Agendamento pelo WhatsApp:**
   - Abra a página do seu perfil público (`/p/seunome`).
   - Clique no botão de agendar pelo WhatsApp.
   - Envie a mensagem com o código do profissional e siga o passo a passo com o robô escolhendo serviço, data, horário e nome.
   - No painel, veja a reserva aparecer no topo da tela em **Reservas Pendentes**.
   - Clique em **Aprovar** e confira a confirmação!
