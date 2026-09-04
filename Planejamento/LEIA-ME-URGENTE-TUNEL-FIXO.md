# 🚨 ATENÇÃO OBRIGATÓRIA: TÚNEL FIXO DA VPS (NÃO ESQUECER!)

> ### ⚠️ O TÚNEL ATUAL DO WHATSAPP É TEMPORÁRIO!
> **URL ATUAL:** `https://skill-uses-leads-label.trycloudflare.com`  
> **SE A VPS DA ORACLE REINICIAR, ESSA URL VAI MORRER E O BOT VAI PARAR!**

---

## 📌 O QUE VOCÊ DEVE FAZER ASSIM QUE TIVER SEU DOMÍNIO PRÓPRIO:

### 1. ENTRAR NO CLOUDFLARE ZERO TRUST:
* ACESSE: **[one.dash.cloudflare.com](https://one.dash.cloudflare.com)**
* VÁ EM: **NETWORKS** ➔ **TUNNELS** ➔ **CREATE A TUNNEL**

### 2. CRIAR O TÚNEL PERMANENTE:
* ESCOLHA O NOME: **`evolution-whatsapp`**
* ESCOLHA: **CLOUDFLARED**
* COPIE O COMANDO DE INSTALAÇÃO QUE COMEÇA COM:
  ```bash
  sudo cloudflared service install eyJh...
  ```
* RODE ESSE COMANDO NO TERMINAL DA SUA VPS!  
  *(ELE CRIA UM SERVIÇO NO SYSTEMD QUE NUNCA MORRE E REINICIA SOZINHO)*

### 3. CONFIGURAR A ROTA PÚBLICA (PUBLIC HOSTNAME):
* **SUBDOMÍNIO:** `whatsapp-api`
* **DOMÍNIO:** `seudominio.com.br` (SELECIONE SEU DOMÍNIO)
* **TYPE:** `HTTP`
* **URL:** `localhost:8080`

### 4. ATUALIZAR NA VERCEL:
* MUDE NA VERCEL (**ENVIRONMENT VARIABLES**):
  * `EVOLUTION_API_URL` = `https://whatsapp-api.seudominio.com.br`
  * `EVOLUTION_API_HOST_PERMITIDO` = `whatsapp-api.seudominio.com.br`
* DÊ **REDEPLOY**!

---

## 🛑 SE A VPS REINICIAR ANTES DE VOCÊ FAZER O TÚNEL FIXO:
1. CONECTE NA VPS VIA SSH:
   ```bash
   ssh -i .keys/ssh-key-2026-08-16.key ubuntu@134.65.226.153
   ```
2. RODE:
   ```bash
   cloudflared tunnel --url http://localhost:8080 > ~/cloudflared.log 2>&1 &
   ```
3. PEGUE A NOVA URL GERADA NO LOG:
   ```bash
   grep -o 'https://[a-zA-Z0-9.-]*\.trycloudflare\.com' ~/cloudflared.log | tail -n 1
   ```
4. ATUALIZE A VARIÁVEL `EVOLUTION_API_URL` E `EVOLUTION_API_HOST_PERMITIDO` NA VERCEL E DÊ REDEPLOY!
