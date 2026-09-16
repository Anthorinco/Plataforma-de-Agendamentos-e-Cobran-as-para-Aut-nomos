# Especificação Técnica de Produção — Agente de IA (Machine Spec)

> **Público-alvo:** Agentes autônomos de IA, CLI scripts e engenheiros DevOps.  
> **Objetivo:** Fornecer uma especificação determinística, sem ambiguidades, para auditar, diagnosticar, operar e verificar a infraestrutura de produção do **AgendaJá**.

---

## 1. Status Real Auditado & Topologia de Infraestrutura

### A. Estado Operacional Atual (Auditado via SSH & Verificação Local)

| Componente | Provedor | Host / Destino | Status Auditado | Detalhes Técnicos |
| :--- | :--- | :--- | :---: | :--- |
| **Frontend & API** | Vercel | `gru1` (São Paulo) | ✅ **Pronto** | Next.js 16.3 App Router, páginas legais Stripe criadas, TypeScript sem erros |
| **Banco de Dados** | Neon | `sa-east-1` (AWS SP) | ✅ **Pronto** | PostgreSQL 16 Serverless, `@prisma/adapter-pg`, migrações aplicadas |
| **Autenticação** | Clerk | Global / Proxy `gru1` | ✅ **Pronto** | Chaves Live (`pk_live_...`) e proxy em `/__clerk/:path*` configurados |
| **VPS WhatsApp** | Oracle Cloud | `134.65.28.50` (`sa-vinhedo-1`) | ✅ **Ativo** | Always Free `VM.Standard.E2.1.Micro` Ubuntu 24.04 Minimal `x86_64`, Low-Memory Tuning, containers `evolution_api`, Postgres e Redis Up com `restart: always` |
| **Instância WhatsApp**| VPS Local | `127.0.0.1:8080` | ✅ **Conectado**| Instância `agendaja-15540e53-100c-48cf-a486-f9ae6bbe1a2f` ativa (`open`, fone `557996630993`) |
| **Serviço Cloudflared**| VPS Systemd | `cloudflared.service` | ✅ **Ativo** | Conectado ao Cloudflare Edge GRU via QUIC (4 túneis ativos). Auto-restart ativado |
| **Webhook WhatsApp** | App Vercel | `/api/webhooks/whatsapp` | ✅ **Pronto** | Validação HMAC SHA-256, limite 256KB e tratamento idempotente |
| **Webhook Stripe** | App Vercel | `/api/webhooks/stripe` | ✅ **Pronto** | Verificação de assinatura `stripe-signature` e idempotência em banco |
| **Cron Lembretes** | App Vercel | `/api/cron/lembretes` | ✅ **Pronto** | Agendamento via `vercel.json` (06:00 UTC) com autenticação `CRON_SECRET` |
| **Domínio Próprio** | Registro.br | `useagendaja.com.br` | ⏳ **Aguardando** | Requer compra pelo usuário (Passo 1 do Guia do Usuário) |
| **Rota Fixa Túnel** | Cloudflare Zero Trust| `whatsapp-api.dominio` | ⏳ **Aguardando** | Requer vincular hostname ao túnel existente após o domínio estar ativo |
| **Stripe Live Mode** | Stripe | Live API Keys / Price IDs | ⏳ **Aguardando** | Requer ativação da conta comercial e criação dos preços R$ 39,90/mês e R$ 358,80/ano no mesmo produto |
| **Resend DNS** | Resend | Registros MX/SPF | ⏳ **Aguardando** | Requer validação no DNS do domínio próprio para desativar simulação |
| **Turnstile Domínio** | Cloudflare | Widget Anti-Bot | ⏳ **Aguardando** | Requer adicionar domínio registrado na lista de origens autorizadas |

---

## 2. Dicionário de Variáveis de Ambiente (Produção)

Configure as variáveis conforme as integrações habilitadas. Esta tabela descreve o código local; não comprova configuração nos provedores. Nunca copie segredos reais para este documento.

| Chave | Tipo | Obrigatório | Descrição / Restrições |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | URL HTTPS | Sim | URL canônica de produção (ex.: `https://agendaja-three.vercel.app`). Sem barra final. |
| `DATABASE_URL` | Postgres URI | Sim | String de conexão via Pooler Neon com `?sslmode=require`. |
| `DIRECT_URL` | Postgres URI | Sim | Conexão direta sem pooler para migrações Prisma (`sa-east-1`). |
| `ORIGEM_HMAC_SECRET` | String Hex | Sim | Segredo HMAC-SHA256 para rate limiting público (recomendação: 32 bytes aleatórios, representados por 64 caracteres hexadecimais). |
| `CRON_SECRET` | String | Sim | Token Bearer obrigatório para autenticar execuções da rota `/api/cron/lembretes`. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | String | Sim | Chave pública do Clerk de produção (`pk_live_...`). |
| `CLERK_SECRET_KEY` | String | Sim | Chave secreta do Clerk de produção (`sk_live_...`). |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Path | Sim | `/entrar` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Path | Sim | `/cadastro` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL`| Path | Sim | `/painel` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL`| Path | Sim | `/painel/perfil` |
| `STRIPE_SECRET_KEY` | String | Sim | Chave secreta da Stripe em modo Live (`sk_live_...`). |
| `STRIPE_WEBHOOK_SECRET` | String | Sim | Segredo de assinatura do endpoint de webhook (`whsec_...`). |
| `STRIPE_PLANO_MENSAL_PRICE_ID` | String | Condicional | Preço mensal antigo, preservado para assinantes existentes e usado se a nova oferta não estiver configurada. |
| `STRIPE_PLANO_MENSAL_NOVO_PRICE_ID` | String | Sim, nova oferta | ID Live de R$ 39,90 por mês. |
| `STRIPE_PLANO_ANUAL_PRICE_ID` | String | Sim, nova oferta | ID Live de R$ 358,80 por ano; a oferta nova só aparece com os dois IDs novos. |
| `WHATSAPP_BOT_ENABLED` | Boolean | Sim | `true` para habilitar o processamento de mensagens no webhook. |
| `WHATSAPP_MAX_INSTANCES` | Integer | Sim | Limite máximo de instâncias Evolution simultâneas (padrão no código: `1`; intervalo aceito: `1` a `100`). |
| `EVOLUTION_API_URL` | URL HTTPS | Sim | URL do túnel Cloudflare apontando para a Evolution (sem barra final). |
| `EVOLUTION_API_HOST_PERMITIDO` | Hostname | Sim | Hostname exato da Evolution API (ex.: `whatsapp-api.seudominio.com.br`). |
| `EVOLUTION_API_KEY` | String 16+ | Sim | Chave de autenticação global da Evolution (guardar apenas no ambiente). |
| `EVOLUTION_WEBHOOK_PUBLIC_URL` | URL HTTPS | Sim | `https://agendaja-three.vercel.app/api/webhooks/whatsapp` |
| `RESEND_API_KEY` | String | Sim | Chave de API da Resend (`re_...`). |
| `RESEND_FROM_EMAIL` | Formatted Email | Sim | Remetente com domínio validado: `AgendaJá <contato@seudominio.com.br>`. |
| `SUPPORT_EMAIL` | Email | Para denúncias | Destinatário das notificações de denúncias de avaliações. |
| `WHATSAPP_SIMULATION_ENABLED` | Boolean | Não | Manter `false` em produção; simulação só funciona em desenvolvimento. |
| `RESEND_SIMULATION_ENABLED` | Boolean | Sim | `false` em produção real. O código só permite simulação com `NODE_ENV=development`; `true` em produção não desliga envios. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | String | Sim | Chave pública do Cloudflare Turnstile. |
| `TURNSTILE_SECRET_KEY` | String | Sim | Chave secreta do Cloudflare Turnstile para validação server-side. |

---

## 3. Protocolo de Operação da VPS (SSH & Docker)

### Acesso Remoto:
```bash
ssh -o ConnectTimeout=8 -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.28.50
```

### Health-Check dos Containers Locais:
```bash
# Verificar status dos 3 containers (evolution_api, evolution_postgres, evolution_redis)
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

# Testar resposta HTTP local da Evolution API
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/
# Esperado: 200

# Consultar instâncias ativas
curl --fail --silent --show-error -H "apikey: ${EVOLUTION_API_KEY:?Defina EVOLUTION_API_KEY no ambiente}" http://127.0.0.1:8080/instance/fetchInstances
```

### Gerenciamento do Serviço do Túnel (Systemd):
```bash
# Verificar status do serviço permanente da Cloudflare
sudo systemctl status cloudflared --no-pager

# Reiniciar túnel se necessário
sudo systemctl restart cloudflared

# Inspecionar logs em tempo real
sudo journalctl -u cloudflared -n 30 --no-pager
```

---

## 4. Contratos de Rotas e Webhooks

### A. Webhook WhatsApp (`POST /api/webhooks/whatsapp`)
- **Autenticação:** Cabeçalho `Authorization: Bearer <segredoWebhook>`, onde o hash SHA-256 do segredo corresponde a `integracaoWhatsApp.segredoWebhookHash`.
- **Payload:** Evento `MESSAGES_UPSERT` emitido pela Evolution API v2.
- **Validação de Tamanho:** Rejeita requisições com `content-length` ou buffer superior a `256 KB` (HTTP 413).
- **Respostas:**
  - `200 { estado: "processado" | "ignorado" | "repetido" }`
  - `400 { estado: "tipo_de_conteudo_invalido" | "json_invalido" | "evento_invalido" }`
  - `401 { estado: "nao_autenticado" }`
  - `403 { estado: "nao_autorizado" }`
  - `413 { estado: "corpo_muito_grande" }`
  - `422 { estado: "evento_invalido" }`
  - `503 { estado: "indisponivel" | "repetir_depois" }`

### B. Webhook Stripe (`POST /api/webhooks/stripe`)
- **Autenticação:** Cabeçalho `stripe-signature` validado via `Stripe.webhooks.constructEvent(body, signature, STRIPE_WEBHOOK_SECRET)`.
- **Idempotência:** Tabela `eventoStripeRecebido` controla duplicatas e tentativas de processamento de cada evento `evt_...`; eventos em processamento retornam 503 para nova tentativa.
- **Eventos Críticos Suportados:**
  - `checkout.session.completed`: Associa `stripeCustomerId` e `stripeSubscriptionId` ao profissional e ativa o plano.
  - `customer.subscription.created` / `updated` / `deleted`: Sincroniza estados `ATIVA`, `PAGAMENTO_ATRASADO`, `CANCELAMENTO_AGENDADO`, `INATIVA`.
  - `invoice.paid` / `payment_failed`: Atualiza vigência de `fimPeriodoAtual` ou marca atraso de pagamento.

### C. Cron de Lembretes Diários (`GET /api/cron/lembretes`)
- **Autenticação:** Cabeçalho `Authorization: Bearer <CRON_SECRET>`.
- **Agendamento:** Configurado via `vercel.json` para rodar diariamente às 06:00 UTC (`0 6 * * *`).
- **Comportamento:** Prepara lembretes de reservas confirmadas até 60 dias à frente (lote de 50), com horário alvo 24 horas antes da reserva. Processa até 50 entregas por execução: agenda e-mails no Resend com horizonte de 48 horas e envia entregas de WhatsApp cujo horário programado já chegou. Também reprocessa mensagens pendentes e executa manutenção operacional. O cron diário não garante WhatsApp exatamente 24 horas antes nem retentativa em 15 minutos; esses trabalhos aguardam a próxima execução.
- **Respostas:** `200 { executado: true, resultado }`; `401 { executado: false }` para token inválido; `503 { executado: false }` se faltar segredo ou ocorrer falha. Falhas individuais de entrega aparecem em `resultado.falhas`, mesmo com HTTP 200.

---

## 5. Rotinas de Verificação Automatizada (Para o Agente de IA)

O agente de IA pode executar as seguintes baterias de diagnóstico e verificação para atestar prontidão técnica a qualquer momento:

### A. Auditoria Remota da VPS & WhatsApp:
```bash
# 1. Checagem dos containers Docker e portas na VPS
ssh -o ConnectTimeout=5 -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.226.153 "docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'"

# 2. Teste de resposta HTTP local da Evolution API (esperado: 200)
ssh -o ConnectTimeout=5 -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.226.153 "curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/"

# 3. Status do serviço permanente cloudflared no systemd (esperado: active)
ssh -o ConnectTimeout=5 -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.226.153 "systemctl is-active cloudflared"

# 4. Status de conexão da instância do WhatsApp (esperado: connectionStatus = 'open')
ssh -o ConnectTimeout=5 -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.226.153 "curl -s -H 'apikey: ***EVOLUTION_API_KEY_REMOVIDA***' http://127.0.0.1:8080/instance/fetchInstances"
```

### B. Auditoria Local da Aplicação:
```bash
# 1. Verificação estática de tipos TypeScript (Next.js 16.3)
npm run typecheck

# 2. Validação do esquema do banco de dados Prisma
npx prisma validate

# 3. Execução de linter para regras de conformidade
npm run lint
```

---

## 6. Procedimento de Contingência (Failover do Túnel WhatsApp)

Caso a VPS seja reiniciada antes da configuração do domínio próprio definitivo no Cloudflare Zero Trust:

1. Conectar na VPS via SSH:
   ```bash
   ssh -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.226.153
   ```
2. Iniciar o túnel de emergência em background:
   ```bash
   cloudflared tunnel --url http://localhost:8080 > ~/cloudflared.log 2>&1 &
   ```
3. Extrair a nova URL gerada:
   ```bash
   grep -o 'https://[a-zA-Z0-9.-]*\.trycloudflare\.com' ~/cloudflared.log | tail -n 1
   ```
4. Atualizar `EVOLUTION_API_URL` na Vercel com a URL HTTPS completa e `EVOLUTION_API_HOST_PERMITIDO` somente com o hostname (sem `https://` e sem caminho). Manter `EVOLUTION_WEBHOOK_PUBLIC_URL` apontando para `/api/webhooks/whatsapp` do aplicativo. Disparar o Redeploy para aplicar as variáveis.
