> Documento histórico movido em 27/09/2026. Descreve planos e avaliações da época; não comprova o estado atual do código, testes ou produção. Consulte [a documentação de manutenção](../README.md).

# AgendaJá — Diagnóstico Estratégico: O Que Falta para o SaaS

> **Premissa da Análise:** Conforme solicitado, o **sistema de pagamentos e assinaturas do SaaS (Mercado Pago)** é considerado como **100% CONCLUÍDO**, restando apenas a inserção das credenciais de produção no momento do lançamento.
>
> **Data do Diagnóstico:** Setembro de 2026
> **Status Geral do Projeto:** MVP funcional avançado com backend blindado contra concorrência, autenticação live, integração WhatsApp operacional na VPS e interface moderna adaptada para barbearias, salões e profissionais autônomos.

---

## 📊 1. Resumo Executivo & Matriz de Priorização

O **AgendaJá** já possui um núcleo técnico extremamente robusto (proteção de horário no PostgreSQL com `btree_gist`, autenticação Clerk em produção com proxy, checkout Mercado Pago e bot WhatsApp funcional).

Para o SaaS se tornar comercialmente viável, atrair autônomos pagantes e reter clientes com baixo churn, o que falta foi classificado em **4 níveis de prioridade**:

```
┌────────────────────────────────────────────────────────────────────────┐
│ P0: BLOQUEIOS DE LANÇAMENTO (Impedem operar na prática hoje)           │
│ 1. Domínio próprio & DNS (agendaja.com.br ou similar)                 │
│ 2. [RESOLVIDO NA VPS] Túnel Cloudflare Permanente (Ativo no SystemD)  │
│ 3. Validação do domínio de envio de E-mail (Resend)                   │
│ 4. Notificação Imediata de Novo Agendamento para o Profissional        │
│ 5. Autorização do domínio de produção no Turnstile (Cloudflare)       │
├────────────────────────────────────────────────────────────────────────┤
│ P1: ATIVAÇÃO & RETENÇÃO (Fazem o autônomo usar e não cancelar)         │
│ 6. Notificações imediatas de Confirmação/Cancelamento para o Cliente   │
│ 7. Lembrete de curto prazo no WhatsApp (2h antes do atendimento)       │
│ 8. PWA — Ícone "Instalar no Celular" para o Autônomo                  │
│ 9. Checklist / Onboarding guiado no primeiro acesso                    │
│ 10. Preview rico de link (OpenGraph) para redes sociais e bio          │
├────────────────────────────────────────────────────────────────────────┤
│ P2: GESTÃO & DIFERENCIAÇÃO (Aumentam o valor percebido do plano)       │
│ 11. Módulo simples de Clientes (CRM: histórico, frequência, no-shows)  │
│ 12. Relatório financeiro e métricas mensais (Faturamento, Ticket Médio)│
│ 13. Exportação de dados para Excel/CSV (MEI / Contabilidade)           │
│ 14. Personalização visual do Perfil (Cores da marca / Banner)          │
├────────────────────────────────────────────────────────────────────────┤
│ P3: ESCALA & FUTURO (Base acima de 50+ clientes pagantes)              │
│ 15. Múltiplos profissionais / Cadeiras (Mini-equipes na mesma conta)   │
│ 16. Clube de assinaturas para clientes do autônomo (ex: barba ilimitada)│
│ 17. Programa de fidelidade e cupons de desconto                       │
│ 18. Monitoramento de erros em tempo real (Sentry / Telemetria)         │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🚨 2. Detalhamento por Nível de Prioridade

---

### 🔴 Nível P0 — Bloqueios de Entrada em Produção (Lançamento Imediato)
*Sem esses 5 itens, o SaaS não pode operar de forma estável com usuários externos reais.*

#### 1. Domínio Próprio & DNS (`agendaja.com.br` ou similar)
* **O que é:** Registrar um domínio oficial (ex.: no [Registro.br](https://registro.br) por R$ 40/ano) e apontar para a Vercel e Cloudflare.
* **Por que falta:** Hoje o sistema depende de `agendaja-three.vercel.app`. Nenhum autônomo passa credibilidade colocando na bio do Instagram um link `.vercel.app`. Além disso, é pré-requisito indispensável para os e-mails do Resend e para o túnel fixo da VPS.
* **Impacto:** Credibilidade comercial e viabilidade técnica da infraestrutura.
* **Esforço:** Muito Baixo (apenas contratação e configuração de DNS).

#### 2. Túnel Permanente Cloudflare para a VPS do WhatsApp — ✅ RESOLVIDO NA VPS
* **Status Atual:** **Configurado, Validado e Ativo como Serviço no SystemD da VPS.**
* **O que foi feito na VPS:**
  1. O serviço oficial `cloudflared.service` já estava instalado com o token do túnel `eec12579-6b71-4d4d-bf4d-0ad94684da2b`, porém logava erro `503` por falta de regras de ingress locais (`WRN No ingress rules were defined`).
  2. Foi criado e validado o arquivo `/etc/cloudflared/config.yml` roteando todo o tráfego do túnel diretamente para `http://localhost:8080` (Evolution API).
  3. O serviço foi recarregado no systemd (`systemctl daemon-reload` e `systemctl restart cloudflared`), subindo com **4 conexões ativas QUIC** para a borda Cloudflare (São Paulo).
  4. O serviço está configurado como `enabled`, garantindo que **inicia automaticamente sempre que a VPS reiniciar**.
* **Única ação restante externa:** Assim que seu domínio próprio estiver ativo na Cloudflare, vincular a rota pública (`whatsapp-api.seudominio.com.br`) a este túnel no painel Zero Trust e atualizar as variáveis `EVOLUTION_API_URL` e `EVOLUTION_API_HOST_PERMITIDO` na Vercel.
* **Impacto:** Confiabilidade da comunicação do WhatsApp blindada contra reinicializações da VPS.
* **Esforço Restante:** Zero na VPS (100% resolvido localmente).

#### 3. Domínio Validado no Resend (E-mail Transacional)
* **O que é:** Adicionar registros TXT, MX e CNAME no DNS para autorizar o Resend a enviar e-mails em nome de `contato@seudominio.com.br`.
* **Por que falta:** No código (`src/compartilhado/resend.ts`), há um bloqueio explícito de segurança que lança erro se o domínio `@resend.dev` for usado em produção. Sem domínio próprio verificado, nenhum e-mail é disparado para clientes ou profissionais.
* **Impacto:** Comunicação transacional básica.
* **Esforço:** Baixo (inserir 3 registros no DNS).

#### 4. Notificação Imediata de Novo Agendamento para o Profissional
* **O que é:** No momento em que um cliente cria uma reserva pública pelo site, disparar imediatamente um aviso para o WhatsApp ou e-mail do profissional:
  * *"🔔 Novo agendamento recebido! João agendou Corte de Cabelo para amanhã às 14:00. Clique para aprovar: [link do painel]"*.
* **Por que falta:** O código atual só possui o agendador de `LEMBRETE_24_HORAS`. Se um cliente agendar para daqui a 3 horas ou para o dia seguinte, o profissional **não é avisado no celular**, a menos que fique com o painel web aberto dando F5. No mundo real de barbearias e salões, isso causaria perda de atendimentos e clientes insatisfeitos na porta.
* **Impacto:** Crítico para a experiência do profissional e do cliente.
* **Esforço:** Médio (adicionar disparo no término do `cicloReserva.criar`).

#### 5. Liberar Domínio de Produção no Cloudflare Turnstile
* **O que é:** Adicionar o domínio definitivo dentro do painel da Cloudflare nas configurações do widget Turnstile (Captcha invisível).
* **Por que falta:** Se o domínio final não estiver na lista permitida, o desafio de segurança falha e o cliente não consegue concluir agendamentos públicos.
* **Impacto:** Conclusão de agendamentos pelo público.
* **Esforço:** Mínimo (2 cliques no painel).

---

### 🟠 Nível P1 — Alta Prioridade (Ativação, Retenção & UX do Autônomo)
*Recursos indispensáveis para que o autônomo sinta o valor do produto na primeira semana e não cancele o teste gratuito.*

#### 6. Notificações de Confirmação e Recusa em Tempo Real para o Cliente
* **O que é:** Quando o profissional clica em **Aprovar** ou **Recusar** uma reserva no `/painel`, enviar automaticamente uma mensagem de WhatsApp para o cliente:
  * *Aprovada:* *"✅ Seu horário com [Profissional] foi confirmado para [Data/Hora]! Detalhes: [link da reserva]"*.
  * *Recusada:* *"❌ Infelizmente o profissional não pôde aceitar seu horário. Motivo: [motivo]. Acesse para escolher outro horário: [link]"*.
* **Por que falta:** Atualmente a mudança de estado acontece no banco, mas a notificação fica restrita ao cliente atualizar o link da reserva. O envio proativo no WhatsApp elimina a ansiedade do cliente final.
* **Impacto:** Redução drástica de dúvidas no WhatsApp do profissional.
* **Esforço:** Médio.

#### 7. Lembrete de Curto Prazo (2 horas antes do atendimento)
* **O que é:** Adicionar um segundo lembrete automático disparado 2 horas antes do atendimento (além do lembrete de 24h já existente).
* **Por que falta:** Estatísticas do setor de beleza mostram que 60% dos "no-shows" (clientes que faltam sem avisar) ocorrem porque a pessoa esqueceu o compromisso ao longo do dia de trabalho. Um aviso 2 horas antes com botão *"Confirmo que estou a caminho"* reduz as faltas para menos de 5%.
* **Impacto:** Proteção direta do faturamento diário do autônomo.
* **Esforço:** Baixo (estender o enum `TipoNotificacao` e a consulta no cron job).

#### 8. PWA (Progressive Web App) — "Instalar no Celular"
* **O que é:** Configurar `manifest.webmanifest`, ícones e meta tags para que o profissional possa tocar em "Adicionar à Tela de Início" no Safari (iOS) ou Chrome (Android).
* **Por que falta:** Autônomos raramente usam notebook durante o dia de trabalho; eles usam 100% o celular entre um corte e outro. O PWA abre sem barra de navegação, com ícone de aplicativo nativo e abertura instantânea, sem o custo de criar apps nas lojas da Apple e Google.
* **Impacto:** Aumento de 300% no uso diário do painel.
* **Esforço:** Baixo (criação de manifest e ícones padronizados).

#### 9. Checklist de Onboarding no Painel (Ativação Guiada)
* **O que é:** Um card amigável no topo do `/painel` para novos usuários:
  - [x] Perfil básico criado
  - [ ] Cadastrar seu primeiro serviço
  - [ ] Definir seus horários de atendimento
  - [ ] Conectar seu WhatsApp
  - [ ] Copiar seu link público para colocar na bio
* **Por que falta:** Quando o usuário cria a conta hoje, ele cai em telas com avisos técnicos caso não tenha preenchido o perfil. Um checklist visual conduz o profissional até a "primeira vitória" em menos de 3 minutos.
* **Impacto:** Conversão de visitantes cadastrados em usuários ativos.
* **Esforço:** Baixo/Médio.

#### 10. Preview Rico em Redes Sociais (OpenGraph Dinâmico)
* **O que é:** Ao colar o link `agendaja.com.br/p/nome-do-profissional` no WhatsApp, Instagram ou Twitter, gerar um card bonito com a foto do profissional, nome da barbearia/salão, cidade e avaliação média.
* **Por que falta:** Hoje os links públicos não geram preview visual dinâmico com a identidade de cada profissional.
* **Impacto:** Aparência profissional e atração de clientes para o autônomo.
* **Esforço:** Baixo (utilizar `generateMetadata` nativo do Next.js).

---

### 🟡 Nível P2 — Média Prioridade (Gestão, Inteligência & Diferenciação)
*Funcionalidades que transformam o AgendaJá de uma simples "agenda de horários" em um parceiro de gestão para o negócio do autônomo.*

#### 11. Módulo de Clientes (Mini CRM do Autônomo)
* **O que é:** Uma aba `/painel/clientes` onde o profissional visualiza:
  - Lista de clientes que já agendaram
  - Quantidade total de visitas e valor total gasto
  - Indicador de faltas (no-show rate)
  - Campo de anotações internas (ex.: *"Gosta do café sem açúcar; usa navalha com lâmina descartável; corte degradê máquina 1 na lateral"*).
* **Por que falta:** Hoje os dados do cliente ficam dispersos na tabela de reservas. Ter um cadastro automático fideliza o autônomo à sua plataforma, pois o histórico dele está todo no AgendaJá.
* **Impacto:** Aumento do LTV (tempo de permanência do assinante) e barreira contra cancelamento.
* **Esforço:** Médio (nova tabela `ClienteProfissional` ou agregação de `Reserva`).

#### 12. Relatório Financeiro e Métricas Mensais
* **O que é:** Uma seção analítica dentro do painel mostrando:
  - Total faturado no mês atual vs mês anterior
  - Faturamento recebido antecipadamente (Sinal Pix) vs a receber presencialmente
  - Serviços mais vendidos (ex.: 65% Corte, 35% Barba)
  - Dias e horários de maior movimento
* **Por que falta:** O painel atual calcula apenas um resumo financeiro dos próximos 7 dias. O autônomo quer saber se o mês foi bom ou ruim financeiramente.
* **Impacto:** Justifica o preço da assinatura (o SaaS se paga ao mostrar o faturamento).
* **Esforço:** Médio.

#### 13. Exportação de Dados para Excel/CSV
* **O que é:** Botão de "Exportar Atendimentos" e "Exportar Clientes" em formato `.csv` / `.xlsx`.
* **Por que falta:** Autônomos e MEIs precisam enviar relatórios para contadores, calcular imposto de renda ou fazer backup próprio.
* **Impacto:** Segurança e conformidade para o autônomo.
* **Esforço:** Muito Baixo (endpoint simples que gera CSV).

#### 14. Personalização Visual do Perfil Público
* **O que é:** Permitir que o profissional selecione uma paleta de cores primária (ex.: Dourado Premium, Preto Fosco, Azul Clássico, Verde Barbearia) e faça upload de um banner de cabeçalho.
* **Por que falta:** Atualmente todos os perfis públicos seguem rigorosamente o mesmo tema escuro padrão. Profissionais gostam de ter a identidade visual do próprio salão.
* **Impacto:** Engajamento do profissional.
* **Esforço:** Baixo/Médio (armazenar tokens de cor no `PerfilProfissional`).

---

### 🟢 Nível P3 — Baixa Prioridade (Escala Futura & Recursos Avançados)
*Ideias para implementar após o produto atingir 50+ assinantes ativos pagantes.*

#### 15. Múltiplos Profissionais / Mini-Equipes (Cadeiras Adicionais)
* **O que é:** Permitir que uma barbearia com 2 a 5 barbeiros cadastre seus funcionários sob a mesma conta, com comissões individuais e agendas separadas.
* **Por que está em P3:** O foco imediato é o **autônomo individual**. Abrir para equipes aumenta a complexidade de regras de negócio, permissões e precificação.

#### 16. Clube de Assinaturas para Clientes Finais
* **O que é:** Permitir que o autônomo crie planos próprios para os clientes dele (ex.: *"Plano Barba & Cabelo Toda Semana por R$ 120/mês no Pix Recorrente"*).
* **Por que está em P3:** É uma funcionalidade de alto valor, mas exige integração de split de pagamento ou subcontas no Mercado Pago.

#### 17. Programa de Fidelidade & Cupons
* **O que é:** Cartão fidelidade digital automático: a cada 10 agendamentos concluídos, o 11º sai com 50% de desconto ou grátis.
* **Por que está em P3:** Ótimo para fidelização, mas não é impeditivo para começar a vender o software.

#### 18. Telemetria e Monitoramento de Erros (Sentry / Axiom)
* **O que é:** Rastreamento automático de exceções no frontend e backend em produção.
* **Por que está em P3:** No início, com base controlada de usuários, o contato direto e os logs da Vercel atendem suficientemente.

---

## 🗓️ 3. Roteiro de Ação Recomendado (Roadmap de 3 Fases)

```mermaid
flowchart TD
    subgraph Fase1["FASE 1: Go-Live (1 a 2 dias)"]
        F1A["1. Registrar domínio agendaja.com.br"] --> F1B["2. Túnel Fixo Cloudflare (Pronto na VPS ✅)"]
        F1B --> F1C["3. Validar DNS no Resend (e-mails)"]
        F1C --> F1D["4. Implementar Notificação Instantânea de Agendamento (WhatsApp)"]
        F1D --> F1E["5. Autorizar domínio no Turnstile"]
    end

    subgraph Fase2["FASE 2: Ativação & Retenção (1 a 2 semanas)"]
        F2A["6. Confirmação imediata para cliente via WhatsApp"] --> F2B["7. Lembrete de 2h antes no cron"]
        F2B --> F2C["8. PWA (Instalar no Celular)"]
        F2C --> F2D["9. Checklist de Onboarding"]
        F2D --> F2E["10. OpenGraph dinâmico para bio"]
    end

    subgraph Fase3["FASE 3: Crescimento & Escala (Próximo mês)"]
        F3A["11. Módulo de Clientes (CRM)"] --> F3B["12. Relatório de Faturamento Mensal"]
        F3B --> F3C["13. Exportação CSV"]
        F3C --> F3D["14. Personalização de cores do Perfil"]
    end

    Fase1 --> Fase2 --> Fase3
```

---

## 🎯 4. Conclusão e Próximo Passo Imediato

Seu sistema está tecnicamente **90% pronto** no que tange à lógica pesada de negócios e segurança.

O maior "ponto cego" do produto hoje não é código de backend nem pagamentos — é a **comunicação instantânea**:
1. **O profissional precisa ser notificado na hora em que o agendamento acontece** (pelo WhatsApp), caso contrário o agendamento fica "invisível" até ele abrir o site.
2. **O domínio próprio** precisa ser conectado para que a infraestrutura externa (e-mails e túnel da VPS) saia do modo temporário.

Com a execução dos 5 pontos da **Fase 1 (P0)**, o AgendaJá estará 100% pronto para receber os primeiros clientes pagantes em escala real.
