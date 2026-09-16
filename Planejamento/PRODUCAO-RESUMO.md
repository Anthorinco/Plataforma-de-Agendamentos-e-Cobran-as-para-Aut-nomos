# AgendaJá — Resumo Operacional de Produção

> **Guias Detalhados Especializados:**
> - 👤 **Para o Usuário (Onde clicar nos painéis web):** [`PRODUCAO-GUIA-USUARIO.md`](./PRODUCAO-GUIA-USUARIO.md)
> - 🤖 **Para Agente de IA (Comandos, variáveis e contratos):** [`PRODUCAO-SPEC-AGENTE.md`](./PRODUCAO-SPEC-AGENTE.md)

---

## 1. Infraestrutura & Acessos

Dados operacionais informados anteriormente; VPS, túnel e painéis não foram revalidados nesta revisão local. A URL temporária pode mudar.
- **App:** `https://agendaja-three.vercel.app` (Região: `gru1` São Paulo / Node 24.x)
- **Banco:** Neon PostgreSQL Serverless (Pooler porta 5432 / Direct porta 5432)
- **Auth:** Clerk Production (`pk_live_...` / Proxy: `/__clerk`)
- **VPS Oracle:** `134.65.28.50` (Always Free `VM.Standard.E2.1.Micro` / Ubuntu 24.04 Minimal `x86_64` / Low-Memory Tuning)
  - SSH: `ssh -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.28.50`
  - Containers: `evolution_api` (porta local `127.0.0.1:8080`), `evolution_postgres`, `evolution_redis`
- **WhatsApp Bot:** Instância `agendaja-15540e53-100c-48cf-a486-f9ae6bbe1a2f` (`557996630993`)
- **Túnel Atual:** `https://orange-better-spirits-fashion.trycloudflare.com`

---

## 2. Pendências Obrigatórias para Lançamento

| # | Serviço | Ação Necessária | Onde Fazer |
|---|---|---|---|
| 1 | **Domínio** | Registrar domínio (ex.: `useagendaja.com.br` R$ 40/ano) | Registro.br |
| 2 | **Cloudflare** | Adicionar domínio; em Zero Trust Tunnels, criar Public Hostname: `whatsapp-api.seudominio.com.br` -> `HTTP localhost:8080` | dash.cloudflare.com |
| 3 | **Stripe** | 1. Ativar conta Live.<br>2. No mesmo produto, criar preços recorrentes de R$ 39,90/mês e R$ 358,80/ano; preservar o preço antigo para assinantes existentes.<br>3. Ativar Customer Portal e configurar os ciclos disponíveis.<br>4. Criar Webhook: `https://agendaja-three.vercel.app/api/webhooks/stripe` (eventos: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`). | dashboard.stripe.com |
| 4 | **Resend** | Validar domínio (registros DNS TXT/MX) e atualizar `RESEND_FROM_EMAIL`. *Simulação disponível somente em desenvolvimento; não substitui domínio validado em produção.*. | resend.com |
| 5 | **Turnstile** | Adicionar `agendaja-three.vercel.app` nos domínios permitidos do widget. | dash.cloudflare.com |

---

## 3. Variáveis de Ambiente (Vercel Produção)

```ini
# App & Banco
NEXT_PUBLIC_APP_URL=https://agendaja-three.vercel.app
DATABASE_URL=postgresql://neondb_owner:***@ep-***-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require
DIRECT_URL=postgresql://neondb_owner:***@ep-***.sa-east-1.aws.neon.tech/neondb?sslmode=require
ORIGEM_HMAC_SECRET=<configurar-no-provedor>
CRON_SECRET=***

# Clerk (Produção)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_Y2xlcmsuYWdlbmRhamEtdGhyZWUudmVyY2VsLmFwcCQ
CLERK_SECRET_KEY=sk_live_***
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/entrar
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/cadastro
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/painel
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/painel/perfil

# Stripe (Produção)
STRIPE_SECRET_KEY=sk_live_***
STRIPE_WEBHOOK_SECRET=whsec_***
STRIPE_PLANO_MENSAL_PRICE_ID=price_***
STRIPE_PLANO_MENSAL_NOVO_PRICE_ID=price_***
STRIPE_PLANO_ANUAL_PRICE_ID=price_***

# WhatsApp / Evolution
WHATSAPP_BOT_ENABLED=true
WHATSAPP_MAX_INSTANCES=10
EVOLUTION_API_URL=https://whatsapp-api.seudominio.com.br
EVOLUTION_API_HOST_PERMITIDO=whatsapp-api.seudominio.com.br
EVOLUTION_API_KEY=<configurar-no-provedor>
EVOLUTION_WEBHOOK_PUBLIC_URL=https://agendaja-three.vercel.app/api/webhooks/whatsapp

# Resend
RESEND_API_KEY=re_***
RESEND_FROM_EMAIL=AgendaJá <contato@seudominio.com.br>
SUPPORT_EMAIL=suporte@seudominio.com.br
RESEND_SIMULATION_ENABLED=false

# Turnstile
NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAAERsdJDuoOnDNu2y
TURNSTILE_SECRET_KEY=<configurar-no-provedor>
```

---

## 4. Comandos da VPS (Cheat Sheet)

```bash
# Conectar
ssh -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.28.50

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


## 6. Ajustes locais — 09/09/2026

Guias alinhados ao código: evento `invoice.paid`, simulação restrita a desenvolvimento, variáveis realmente consumidas e contrato do cron/webhook. Segredos literais removidos destes guias. Rotacionar no provedor as credenciais anteriormente expostas de Evolution, Turnstile e HMAC e atualizar os ambientes consumidores; a remoção do texto não revoga chaves nem limpa histórico.

Validação desta entrega: `npm run lint` aprovado, sem erros ou avisos. Domínio, túnel permanente, Stripe Live, Resend e autorização do hostname Turnstile continuam pendentes nos provedores. Nenhum deploy ou alteração remota foi executado.
