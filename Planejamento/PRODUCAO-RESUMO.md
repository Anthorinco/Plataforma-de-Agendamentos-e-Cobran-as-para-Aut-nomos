# AgendaJá — Resumo Operacional de Produção

## 1. Infraestrutura & Acessos
- **App:** `https://agendaja-three.vercel.app` (Região: `gru1` São Paulo / Node 24.x)
- **Banco:** Neon PostgreSQL Serverless (Pooler porta 5432 / Direct porta 5432)
- **Auth:** Clerk Production (`pk_live_...` / Proxy: `/__clerk`)
- **VPS Oracle:** `134.65.226.153` (Ubuntu 24.04 LTS `x86_64` / AMD EPYC / 2 vCPUs)
  - SSH: `ssh -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.226.153`
  - Containers: `evolution_api` (porta local `127.0.0.1:8080`), `evolution_postgres`, `evolution_redis`
- **WhatsApp Bot:** Instância `agendaja-15540e53-100c-48cf-a486-f9ae6bbe1a2f` (`557996630993`)
- **Túnel Atual:** `https://skill-uses-leads-label.trycloudflare.com`

---

## 2. Pendências Obrigatórias para Lançamento

| # | Serviço | Ação Necessária | Onde Fazer |
|---|---|---|---|
| 1 | **Domínio** | Registrar domínio (ex.: `useagendaja.com.br` R$ 40/ano) | Registro.br |
| 2 | **Cloudflare** | Adicionar domínio; em Zero Trust Tunnels, criar Public Hostname: `whatsapp-api.seudominio.com.br` -> `HTTP localhost:8080` | dash.cloudflare.com |
| 3 | **Stripe** | 1. Ativar conta Live.<br>2. Criar produto "Plano Mensal" R$ 29,99/mês.<br>3. Ativar Customer Portal em Configurações > Faturamento.<br>4. Criar Webhook: `https://agendaja-three.vercel.app/api/webhooks/stripe` (eventos: `checkout.session.completed`, `customer.subscription.*`, `invoice.payment_*`). | dashboard.stripe.com |
| 4 | **Resend** | Validar domínio (registros DNS TXT/MX) e atualizar `RESEND_FROM_EMAIL`. *(Ou setar `RESEND_SIMULATION_ENABLED=true` temporariamente)*. | resend.com |
| 5 | **Turnstile** | Adicionar `agendaja-three.vercel.app` nos domínios permitidos do widget. | dash.cloudflare.com |

---

## 3. Variáveis de Ambiente (Vercel Produção)

```ini
# App & Banco
NEXT_PUBLIC_APP_URL=https://agendaja-three.vercel.app
DATABASE_URL=postgresql://neondb_owner:***@ep-***-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require
DIRECT_URL=postgresql://neondb_owner:***@ep-***.sa-east-1.aws.neon.tech/neondb?sslmode=require
ORIGEM_HMAC_SECRET=c794e63d81b29a008fa75e53e4b711910d65b1120e2343949f25712f55819ba8
CRON_SECRET=***

# Clerk (Produção)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_Y2xlcmsuYWdlbmRhamEtdGhyZWUudmVyY2VsLmFwcCQ
CLERK_SECRET_KEY=sk_live_***
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/entrar
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/cadastro
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/painel
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/painel/perfil

# Stripe (Produção)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_***
STRIPE_SECRET_KEY=sk_live_***
STRIPE_WEBHOOK_SECRET=whsec_***
STRIPE_PLANO_MENSAL_PRICE_ID=price_***

# WhatsApp / Evolution
WHATSAPP_BOT_ENABLED=true
WHATSAPP_MAX_INSTANCES=10
EVOLUTION_API_URL=https://whatsapp-api.seudominio.com.br
EVOLUTION_API_HOST_PERMITIDO=whatsapp-api.seudominio.com.br
EVOLUTION_API_KEY=***EVOLUTION_API_KEY_REMOVIDA***
EVOLUTION_INSTANCE_NAME=agendaja
EVOLUTION_WEBHOOK_PUBLIC_URL=https://agendaja-three.vercel.app/api/webhooks/whatsapp

# Resend
RESEND_API_KEY=re_***
RESEND_FROM_EMAIL=AgendaJá <contato@seudominio.com.br>
RESEND_SIMULATION_ENABLED=false

# Turnstile
NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAAERsdJDuoOnDNu2y
TURNSTILE_SECRET_KEY=0x4AAAAAAERsdD-R6cKu2DSmBZGsWlOlSXw
```

---

## 4. Comandos da VPS (Cheat Sheet)

```bash
# Conectar
ssh -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.226.153

# Status dos containers
docker ps

# Reiniciar Evolution
cd ~/evolution-api && docker compose restart

# Logs do túnel permanente (systemd)
sudo systemctl status cloudflared
sudo journalctl -u cloudflared -f

# Se a VPS reiniciar antes do túnel fixo (subir trycloudflare de emergência):
cloudflared tunnel --url http://localhost:8080 > ~/cloudflared.log 2>&1 &
grep -o 'https://[a-zA-Z0-9.-]*\.trycloudflare\.com' ~/cloudflared.log | tail -n 1
```

---

## 5. Roteiro Rápido de Teste (Pós-Configuração)
1. `/cadastro` -> Criar conta -> `/painel/perfil` preencher dados.
2. `/painel/assinatura` -> Clicar em Assinar -> Checkout Stripe -> Webhook ativa conta.
3. `/p/[slug]` -> Agendar serviço -> Verificar reserva no topo do `/painel` -> Aprovar.
4. WhatsApp -> Enviar mensagem -> Bot conduz fluxo de reserva -> Confirmar no painel.
