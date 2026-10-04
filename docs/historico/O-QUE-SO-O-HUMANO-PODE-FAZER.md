> Documento histórico movido em 27/09/2026. Descreve planos e avaliações da época; não comprova o estado atual do código, testes ou produção. Consulte [a documentação de manutenção](../README.md).

# AgendaJá — O Que SÓ O HUMANO Consegue Resolver

> **Objetivo deste documento:** Mapear rigorosamente todas as ações, contratações e configurações que dependem **exclusivamente de você (fundador/humano)** por envolverem CPF/CNPJ, cartão de crédito, titularidade legal ou acessos autenticados a painéis de terceiros (onde a IA não tem nem deve ter acesso).
>
> **Status:** Todas as tarefas de código e da VPS que a IA podia fazer foram ou podem ser feitas de forma autônoma. O que resta aqui é o roteiro de ações humanas externas para colocar o SaaS para rodar comercialmente.

---

## 🧭 Matriz de Prioridades Humanas (Roteiro de Lançamento)

```
┌────────────────────────────────────────────────────────────────────────┐
│ P0: IMPRESCINDÍVEL PARA LANÇAMENTO (Bloqueios Externos de Produção)    │
│ 1. Registrar Domínio Próprio (.com.br) no Registro.br                  │
│ 2. Apontar o Domínio para a Cloudflare (Trocar Nameservers)            │
│ 3. Criar a Rota Pública (Public Hostname) no Cloudflare Zero Trust     │
│ 4. Validar o Domínio no Resend (Inserir Registros DNS TXT/MX)          │
│ 5. Autorizar o Domínio no Cloudflare Turnstile                         │
│ 6. Obter Credenciais Live do Mercado Pago (Access Token & Webhook)     │
│ 7. Colar as Variáveis de Produção na Vercel e dar Redeploy             │
├────────────────────────────────────────────────────────────────────────┤
│ P1: OPERAÇÃO & HOMOLOGAÇÃO REAL (Primeira Semana de Produção)          │
│ 8. Fazer um Teste Real de Pagamento com Cartão Próprio (R$ 39,90)      │
│ 9. Definir Chip/Número Exclusivo para o Robô Central de WhatsApp       │
├────────────────────────────────────────────────────────────────────────┤
│ P2: CRESCIMENTO & EXPANSÃO (Pós-Lançamento)                            │
│ 10. Configurar Tela de Consentimento OAuth do Google (no Clerk)        │
│ 11. Convidar 3 a 5 Autônomos Piloto para Testar Gratuitamente         │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🔴 Nível P0: Imprescindível para Lançamento (Bloqueios Externos)
*Estes 7 passos dependem dos seus cadastros e cartões de crédito. Eles levam cerca de 30 a 45 minutos no total para serem concluídos.*

---

### 1. Registrar Domínio Próprio (.com.br)
* **Por que só o humano faz:** Exige CPF/CNPJ e pagamento (R$ 40/ano).
* **Onde fazer:** [registro.br](https://registro.br).
* **Sugestões de nomes disponíveis para o nicho:**
  * `useagendaja.com.br`
  * `agendaja.app.br`
  * `agendajaoficial.com.br`
  * `appagendaja.com.br`
* **Tempo estimado:** 5 minutos.

---

### 2. Apontar o Domínio para a Cloudflare
* **Por que só o humano faz:** Gerenciamento da zona DNS titular da sua conta.
* **Onde fazer:** [dash.cloudflare.com](https://dash.cloudflare.com) e [registro.br](https://registro.br).
* **Como fazer:**
  1. No painel da Cloudflare, clique em **Add a Site** (coloque o domínio escolhido, selecione o plano gratuito).
  2. A Cloudflare fornecerá dois servidores DNS (ex.: `ara.ns.cloudflare.com` e `bart.ns.cloudflare.com`).
  3. No Registro.br, acerte os DNS do seu domínio colocando os dois nameservers da Cloudflare.
* **Tempo estimado:** 5 minutos (propagação leva de 10 min a 2 horas).

---

### 3. Criar a Rota Pública no Cloudflare Zero Trust (Túnel da VPS)
* **Por que só o humano faz:** Requer vincular o túnel já ativo na VPS com o domínio registrado na sua conta Cloudflare.
* **Onde fazer:** [one.dash.cloudflare.com](https://one.dash.cloudflare.com) (Networks ➔ Tunnels).
* **Como fazer:**
  1. Clique no túnel que já está conectado (**`evolution-whatsapp`**).
  2. Vá na aba **Public Hostname** e clique em **Add a public hostname**.
  3. Preencha:
     * **Subdomain:** `whatsapp-api`
     * **Domain:** Selecione o seu domínio registrado
     * **Type:** `HTTP`
     * **URL:** `localhost:8080`
  4. Clique em **Save Hostname**.
* **Resultado:** Sua Evolution API passará a ter HTTPS permanente em `https://whatsapp-api.seudominio.com.br`.
* **Tempo estimado:** 3 minutos.

---

### 4. Validar o Domínio no Resend (E-mails Transacionais)
* **Por que só o humano faz:** Exige login no painel do Resend e colar entradas DNS na Cloudflare.
* **Onde fazer:** [resend.com/domains](https://resend.com/domains) e [dash.cloudflare.com](https://dash.cloudflare.com).
* **Como fazer:**
  1. No painel do Resend, clique em **Add Domain** e digite seu domínio.
  2. O Resend exibirá 3 ou 4 registros DNS (TXT para SPF, TXT para DKIM e MX).
  3. Acesse a aba **DNS** do seu domínio na Cloudflare e adicione esses registros exatamente como o Resend indicar.
  4. Clique em **Verify Records** no Resend até ficar verde (Verified).
* **Tempo estimado:** 5 minutos.

---

### 5. Autorizar o Domínio no Cloudflare Turnstile (Anti-Bot)
* **Por que só o humano faz:** Adicionar o novo domínio na lista de origens autorizadas.
* **Onde fazer:** [dash.cloudflare.com](https://dash.cloudflare.com) (Turnstile).
* **Como fazer:**
  1. Clique no seu widget Turnstile do AgendaJá.
  2. Em **Allowed Domains**, adicione seu domínio (ex: `seudominio.com.br` e `www.seudominio.com.br`).
  3. Salve as alterações.
* **Tempo estimado:** 2 minutos.

---

### 6. Obter Credenciais Live do Mercado Pago
* **Por que só o humano faz:** Acesso à sua conta jurídica/física bancária do Mercado Pago.
* **Onde fazer:** [mercadopago.com.br/developers/panel](https://mercadopago.com.br/developers/panel).
* **Como fazer:**
  1. Entre na sua aplicação no Mercado Pago Developers.
  2. Alterne de **Modo Teste** para **Modo Produção**.
  3. Copie o **Access Token** de produção (`APP_USR-...`).
  4. Copie a **Public Key** de produção (`APP_USR-...`).
  5. Vá em **Notificações Webhook**:
     * Configure a URL: `https://seudominio.com.br/api/webhooks/mercadopago`
     * Eventos selecionados: `Assinaturas / Pagamentos recorrentes (subscription_preapproval)` e `Pagamentos (payment)`.
     * Copie a **Chave Secreta de Assinatura do Webhook**.
* **Tempo estimado:** 10 minutos.

---

### 7. Atualizar as Variáveis de Produção na Vercel e dar Redeploy
* **Por que só o humano faz:** O painel da Vercel é sua conta titular.
* **Onde fazer:** [vercel.com](https://vercel.com) (Seu Projeto ➔ Settings ➔ Environment Variables).
* **O que atualizar:**
  ```ini
  # URLs Oficiais
  NEXT_PUBLIC_APP_URL=https://seudominio.com.br

  # WhatsApp / VPS
  EVOLUTION_API_URL=https://whatsapp-api.seudominio.com.br
  EVOLUTION_API_HOST_PERMITIDO=whatsapp-api.seudominio.com.br

  # Mercado Pago Produção
  MERCADOPAGO_ACCESS_TOKEN=APP_USR-...
  MERCADOPAGO_PUBLIC_KEY=APP_USR-...
  MERCADOPAGO_WEBHOOK_SECRET=...

  # E-mail Produção
  RESEND_FROM_EMAIL=AgendaJá <contato@seudominio.com.br>
  SUPPORT_EMAIL=agendajahubb7.com@gmail.com
  RESEND_SIMULATION_ENABLED=false
  ```
* Após salvar, clique em **Deployments** ➔ Selecione o último commit ➔ **Redeploy**.
* **Tempo estimado:** 5 minutos.

---

## 🟠 Nível P1: Operação & Homologação Real (Primeira Semana)

### 8. Fazer um Teste Real de Pagamento com Cartão Próprio
* **Por que só o humano faz:** Exige cartão de crédito real e conta bancária para validar se o dinheiro entra no Mercado Pago.
* **O que fazer:**
  1. Crie uma conta de teste no AgendaJá como se fosse um cliente novo.
  2. Vá na aba `/painel/assinatura` e assine o plano mensal de R$ 39,90 com seu próprio cartão de crédito.
  3. Verifique se o webhook liberou o acesso imediatamente no painel.
  4. No painel do Mercado Pago, faça o cancelamento/estorno do valor do seu teste.
* **Tempo estimado:** 10 minutos.

### 9. Chip / Número Exclusivo para o Bot de WhatsApp (Recomendado)
* **Por que só o humano faz:** Compra de chip físico ou eSIM (Vivo, Claro, etc.).
* **Por que importa:** Usar o seu número pessoal de celular para disparar centenas de notificações de clientes pode ser desconfortável e arriscado. Comprar um chip de R$ 15 e deixá-lo conectado na VPS como número oficial do "AgendaJá Suporte / Robô" confere aspecto profissional de grande empresa.
* **Tempo estimado:** Decisão operacional.

---

## 🟡 Nível P2: Crescimento & Expansão

### 10. Configurar Login Social Google (Clerk)
* **Por que só o humano faz:** Requer criar projeto no [Google Cloud Console](https://console.cloud.google.com), preencher a tela de consentimento OAuth e colar o `Client ID` e `Client Secret` no Clerk.
* **Impacto:** Permite que autônomos entrem com 1 clique ("Entrar com Google") além do e-mail.
* **Tempo estimado:** 15 minutos.

### 11. Validação Piloto com 3 a 5 Autônomos Reais
* **Por que só o humano faz:** Contato interpessoal, vendas e relacionamento.
* **O que fazer:**
  1. Visite a sua barbearia ou salão de confiança.
  2. Diga: *"Criei uma plataforma que agenda seus clientes pelo WhatsApp sem você precisar responder mensagem cortando cabelo. Vou liberar 30 dias grátis para você testar na sua bancada"*.
  3. Observe o barbeiro usando o painel na sua frente e anote as dúvidas dele.
* **Tempo estimado:** Ongoing.
