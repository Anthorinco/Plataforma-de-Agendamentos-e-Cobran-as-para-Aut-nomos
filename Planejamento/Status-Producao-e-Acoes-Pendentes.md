# Status Atual de Produção e Ações Pendentes (Setembro/2026)

Este documento reflete as configurações reais da infraestrutura, as verificações executadas diretamente no servidor VPS, no deploy da Vercel e nos testes de ponta a ponta.

---

## 📊 Resumo Executivo das Etapas

| Módulo / Serviço | Status | O que já foi feito / resolvido | Pendências restantes |
| :--- | :---: | :--- | :--- |
| **1. Banco de Dados (Neon)** | ✅ **100% Pronto** | Migrações (7), pooler e `DIRECT_URL` validados | Nenhuma |
| **2. Autenticação (Clerk)** | ✅ **100% Pronto** | Chaves de produção `pk_live_...` ativas e auto-proxy `/__clerk` operando com HTTP 200 | Login com Google opcional |
| **3. WhatsApp (VPS / Evolution)** | ✅ **100% Operacional** | Pareado com o número `557996630993`, instância ativa (`open`), webhook configurado, bot habilitado, fluxo real testado e correções de loop/sessão/skew aplicadas | *(Opcional)* Configurar túnel nomeado permanente quando tiver domínio |
| **4. Hospedagem (Vercel)** | ✅ **100% Pronto** | Site no ar em `https://agendaja-three.vercel.app`, CSP dinâmico, Cron ativo, região `gru1` (SP) | Nenhuma |
| **5. Painel do SaaS (Agenda)** | ✅ **100% Pronto** | Gestão de reservas com novo card de Reservas Pendentes no topo do `/painel` | Nenhuma |
| **6. Pagamentos (Stripe)** | 🟡 **Aguardando Webhook** | Página com preços `#precos`, Termos, Privacidade e Reembolso no ar | Registrar endpoint no Stripe e colar `whsec_...` na Vercel |
| **7. Anti-Bot (Turnstile)** | 🟡 **Ação no Painel** | Chaves configuradas no `.env` e integradas no formulário | Adicionar domínio `agendaja-three.vercel.app` no painel Cloudflare |
| **8. E-mails (Resend)** | 🟡 **Aguardando Domínio** | API Key configurada no projeto | Cadastrar e validar domínio próprio no painel do Resend |

---

## 📱 3. WhatsApp com Evolution API na VPS (Conectado e Testado)

Acessamos diretamente a sua VPS (`134.65.226.153`) e o sistema foi colocado em operação real:

### O que já está 100% funcionando:
1. **Infraestrutura da VPS:**
   - Docker e Docker Compose rodando continuamente com `evolution_api`, `evolution_postgres` e `evolution_redis`.
   - Porta 8080 fechada para acessos externos diretos (vinculada a `127.0.0.1:8080`).
   - Cloudflare Tunnel ativo via `cloudflared`.
2. **Pareamento e Conexão:**
   - Instância `agendaja-15540e53-100c-48cf-a486-f9ae6bbe1a2f` conectada com status `open` ao número `557996630993` (Anthoni).
   - Webhook registrado e apontando para `https://agendaja-three.vercel.app/api/webhooks/whatsapp` com token Bearer seguro.
   - Variável `WHATSAPP_BOT_ENABLED=true` ativa na Vercel.
3. **Melhorias de Atendimento e Correções de Bugs:**
   - **Silenciamento no Menu:** O robô não entra mais em loop reenviando o menu para mensagens casuais.
   - **Encerramento de Conversa:** Finalização imediata da sessão (`FINALIZADA`) ao terminar uma reserva, liberando profissional e cliente para conversarem normalmente.
   - **Comandos Universais:** `SAIR` para encerrar em qualquer ponto e `CANCELAR` para cancelar o fluxo; reconhecimento de comandos com acentuação (`INÍCIO`, `SERVIÇOS`).
   - **Skew de Relógio:** Tolerância de 10s para entrega imediata sem retenção na fila.
   - **Validações Rígidas:** Aceitação de datas `DD/MM/AAAA` e `AAAA-MM-DD` com verificação de dias reais no calendário. Rejeição de números corrompidos (`1abc`).
   - **Desempenho:** Região `gru1` (São Paulo) no `vercel.json`, exclusão de webhook do proxy Clerk e `linkPreview: false`.
   - **Botão de Acesso:** Botão "Agendar pelo WhatsApp" disponível no perfil público do profissional com comando pré-preenchido.

---

## 💳 6. Pagamentos e Assinaturas com Stripe (Ação no Painel Stripe)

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
6. Vá na Vercel em **Settings ➔ Environment Variables**, edite `STRIPE_WEBHOOK_SECRET`, cole o valor copiado e faça um **Redeploy**.

---

## 🛡️ 7. Cloudflare Turnstile (Anti-Bot)

Para evitar que o captcha bloqueie reservas legítimas no domínio da Vercel:
1. Acesse o painel da [Cloudflare](https://dash.cloudflare.com) ➔ **Turnstile**.
2. No seu widget existente, clique em **Settings**.
3. Adicione o domínio `agendaja-three.vercel.app` na lista de domínios autorizados e salve.

---

## 📧 8. E-mails Transacionais com Resend (Domínio Próprio)

A chave da API já está no projeto. Em produção, a Resend não permite enviar mensagens de `@resend.dev` para e-mails de clientes externos.

### O que falta você fazer no Resend:
1. Acesse [resend.com/domains](https://resend.com/domains) e clique em **Add Domain**.
2. Adicione seu domínio ou subdomínio (ex: `agendaja.com.br` ou `notificacoes.agendaja.com.br`).
3. Adicione os 3 registros DNS (SPF, DKIM, MX) no seu provedor de domínio (Cloudflare, Registro.br, etc.).
4. Clique em **Verify**.
5. Quando estiver **Verified**, atualize na Vercel a variável `RESEND_FROM_EMAIL` para:
   ```ini
   RESEND_FROM_EMAIL=AgendaJá <contato@seudominio.com.br>
   ```
