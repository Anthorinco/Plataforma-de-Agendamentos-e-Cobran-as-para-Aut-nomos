# Status Atual de Produção e Ações Pendentes (Setembro/2026)

Este documento reflete as configurações reais da infraestrutura e as verificações executadas diretamente no servidor VPS e no deploy da Vercel.

---

## 📊 Resumo Executivo das Etapas

| Módulo / Serviço | Status | O que já foi feito / resolvido | Pendências restantes |
| :--- | :---: | :--- | :--- |
| **1. Banco de Dados (Neon)** | ✅ **100% Pronto** | Migrações, pooler e `DIRECT_URL` validados | Nenhuma |
| **2. Autenticação (Clerk)** | ✅ **100% Pronto** | Chaves de produção `pk_live_...` ativas e auto-proxy `/__clerk` operando com HTTP 200 | Login com Google opcional |
| **3. Pagamentos (Stripe)** | 🟡 **Aguardando Webhook** | Página com preços `#precos`, Termos, Privacidade e Reembolso no ar | Registrar endpoint no Stripe e colar `whsec_...` na Vercel |
| **4. E-mails (Resend)** | 🟡 **Aguardando Domínio** | API Key configurada no projeto | Cadastrar e validar domínio próprio no painel do Resend |
| **5. WhatsApp (VPS / Evolution)** | 🟢 **VPS Configurada e Segura** | Docker, Redis, Postgres e Evolution API rodando; porta 8080 fechada externamente; Cloudflare Tunnel ativo | Escanear QR Code para parear WhatsApp e mudar `WHATSAPP_BOT_ENABLED=true` |
| **6. Hospedagem (Vercel)** | ✅ **100% Pronto** | Site no ar em `https://agendaja-three.vercel.app`, CSP dinâmico, Cron ativo | Nenhuma |
| **7. Anti-Bot (Turnstile)** | 🟡 **Ação no Painel** | Chaves configuradas no `.env` | Adicionar domínio `agendaja-three.vercel.app` no painel Cloudflare |

---

## 🖥️ 5. WhatsApp com Evolution API na VPS (Auditado e Corrigido por Nós)

Acessamos diretamente a sua VPS (`134.65.226.153`) via chave SSH e realizamos todas as verificações e endurecimento de segurança:

### O que encontramos e corrigimos na VPS:
1. **Docker e Contêineres:**
   * O Docker e o Docker Compose estão instalados e funcionando perfeitamente.
   * Contêineres ativos: `evolution_api`, `evolution_postgres` e `evolution_redis`.
2. **Correção de Segurança de Rede:**
   * A porta `8080` estava exposta publicamente para toda a internet (`0.0.0.0:8080`).
   * **Alteração realizada:** Atualizamos o `docker-compose.yml` da VPS para amarrar a porta estritamente a `127.0.0.1:8080:8080`. Agora a Evolution API não aceita conexões diretas desprotegidas pela internet.
3. **Configuração de Produção:**
   * Atualizamos o `.env` da VPS desativando interfaces administrativas expostas (`SWAGGER_ENABLED=false` e `MANAGER_ENABLED=false`).
   * Fixamos `SERVER_URL=https://skill-uses-leads-label.trycloudflare.com`.
4. **Cloudflare Tunnel:**
   * O processo `cloudflared` está ativo no servidor rodando em segundo plano.
   * URL pública segura ativa: `https://skill-uses-leads-label.trycloudflare.com` (respondendo `HTTP 200` com a versão `2.3.7` da Evolution API).
5. **Instância `agendaja`:**
   * A instância do robô já foi criada na Evolution API e está aguardando conexão.

### O que falta para o WhatsApp funcionar 100%:
- [ ] **Escanear o QR Code:**
  - Acesse o painel da aplicação em `https://agendaja-three.vercel.app/painel/integracoes`.
  - Conecte o aparelho de teste escaneando o QR Code pelo WhatsApp do celular.
- [ ] **Ligar o Bot na Vercel:**
  - No painel da Vercel (**Settings ➔ Environment Variables**), mude a variável `WHATSAPP_BOT_ENABLED` de `false` para `true` e faça um Redeploy.

---

## 💳 3. Pagamentos e Assinaturas com Stripe (Ação no Painel Stripe)

Todas as páginas exigidas pelo Stripe foram criadas e estão no ar:
- Preços: `https://agendaja-three.vercel.app/#precos`
- Termos de Uso: `https://agendaja-three.vercel.app/termos`
- Privacidade (LGPD): `https://agendaja-three.vercel.app/privacidade`
- Cancelamento e Reembolso: `https://agendaja-three.vercel.app/reembolso`
- Fale Conosco: `https://agendaja-three.vercel.app/contato`

### O que falta você fazer no Stripe:
1. Acesse [dashboard.stripe.com/webhooks](https://dashboard.stripe.com/webhooks).
2. Clique em **Adicionar endpoint**.
3. Insira a URL: `https://agendaja-three.vercel.app/api/webhooks/stripe`.
4. Selecione os eventos:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
5. Salve o endpoint e copie o **Segredo de assinatura** (`whsec_...`).
6. Vá na Vercel em **Settings ➔ Environment Variables**, edite `STRIPE_WEBHOOK_SECRET`, cole o valor copiado e dê **Redeploy**.

---

## 📧 4. E-mails Transacionais com Resend (Domínio Próprio)

A chave da API já está no projeto. Porém, em produção a Resend não permite enviar mensagens de `@resend.dev` para e-mails de clientes externos.

### O que falta você fazer no Resend:
1. Acesse [resend.com/domains](https://resend.com/domains) e clique em **Add Domain**.
2. Adicione seu domínio ou subdomínio (ex: `agendaja.com.br` ou `notificacoes.agendaja.com.br`).
3. Adicione os 3 registros DNS (SPF, DKIM, MX) no seu provedor de domínio (Cloudflare, Registro.br, etc.).
4. Clique em **Verify**.
5. Quando estiver **Verified**, atualize na Vercel a variável `RESEND_FROM_EMAIL` para:
   ```ini
   RESEND_FROM_EMAIL=AgendaJá <contato@seudominio.com.br>
   ```

---

## 🛡️ 7. Cloudflare Turnstile (Anti-Bot)

Para evitar que o captcha bloqueie reservas legítimas no domínio da Vercel:
1. Acesse o painel da [Cloudflare](https://dash.cloudflare.com) ➔ **Turnstile**.
2. No seu widget existente, clique em **Settings**.
3. Adicione o domínio `agendaja-three.vercel.app` na lista de domínios autorizados e salve.
