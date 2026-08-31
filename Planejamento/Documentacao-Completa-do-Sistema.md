# 📖 Documentação Completa e Detalhada do Sistema — AgendaJá

> **Versão do Sistema:** 1.0.0 (Produção)  
> **Arquitetura:** Monólito Modular em Next.js 16 (App Router) + TypeScript Estrito + Prisma ORM  
> **Banco de Dados:** Neon PostgreSQL Serverless (AWS São Paulo - `sa-east-1`)  
> **Data de Atualização:** Agosto de 2026

---

## 📑 Índice Geral

1. [Visão Geral e Propósito do SaaS](#1-visão-geral-e-propósito-do-saas)
2. [Stack Tecnológica e Arquitetura](#2-stack-tecnológica-e-arquitetura)
3. [Estrutura de Pastas e Módulos](#3-estrutura-de-pastas-e-módulos)
4. [Mapeamento Detalhado de Todos os Módulos e Funções](#4-mapeamento-detalhado-de-todos-os-módulos-e-funções)
   - 4.1. [Módulo de Perfis Profissionais (`src/modulos/perfis`)](#41-módulo-de-perfis-profissionais)
   - 4.2. [Módulo de Serviços (`src/modulos/servicos`)](#42-módulo-de-serviços)
   - 4.3. [Módulo de Agenda e Reservas (`src/modulos/agenda`)](#43-módulo-de-agenda-e-reservas)
   - 4.4. [Módulo de Assinaturas e Planos (`src/modulos/assinaturas`)](#44-módulo-de-assinaturas-e-planos)
   - 4.5. [Módulo de Integração WhatsApp (`src/modulos/integracoes`)](#45-módulo-de-integração-whatsapp)
   - 4.6. [Módulo de Notificações e Lembretes (`src/modulos/notificacoes`)](#46-módulo-de-notificações-e-lembretes)
   - 4.7. [Módulo de Avaliações (`src/modulos/avaliacoes`)](#47-módulo-de-avaliações)
   - 4.8. [Camada Compartilhada e Segurança (`src/compartilhado`)](#48-camada-compartilhada-e-segurança)
5. [Mapeamento Completo de Telas e Rotas (Frontend)](#5-mapeamento-completo-de-telas-e-rotas-frontend)
6. [Mapeamento de Rotas de API e Webhooks (Backend)](#6-mapeamento-de-rotas-de-api-e-webhooks-backend)
7. [Modelo de Banco de Dados (Prisma Schema Completo)](#7-modelo-de-banco-de-dados-prisma-schema-completo)
8. [Mecanismos Críticos de Segurança e Confiabilidade](#8-mecanismos-críticos-de-segurança-e-confiabilidade)

---

## 1. Visão Geral e Propósito do SaaS

O **AgendaJá** é uma plataforma completa de agendamentos online, atendimento automatizado via WhatsApp e gestão financeira desenvolvida sob medida para **profissionais autônomos e prestadores de serviços** (barbeiros, tatuadores, esteticistas, psicólogos, terapeutas, personal trainers, designers, etc.).

### Problemas Reais que o SaaS Resolve:
1. **Faltas e Cancelamentos de Última Hora (*No-show*):** Permite cobrar um sinal antecipado via Pix diretamente para a chave do profissional antes de confirmar o horário.
2. **Tempo Perdido Respondendo Mensagens no WhatsApp:** O cliente clica no link da bio do Instagram, vê os horários livres em tempo real e agenda em menos de 1 minuto, ou interage com um bot oficial no WhatsApp.
3. **Agendamentos Duplicados (*Double-Booking*):** Motor de concorrência no banco de dados que impede que dois clientes reservem o mesmo segundo.
4. **Esquecimentos:** Disparo automático de lembretes 24 horas antes do atendimento por WhatsApp e E-mail.
5. **Previsibilidade Financeira:** O autônomo visualiza em tempo real quanto já recebeu, quanto tem a receber no dia do atendimento e previsões futuras.

---

## 2. Stack Tecnológica e Arquitetura

O sistema adota o padrão de **Monólito Modular** sobre o ecossistema moderno do Next.js:

* **Framework Fullstack:** Next.js 16 (App Router com React Server Components e Server Actions).
* **Linguagem:** TypeScript em modo estrito (`strict: true`, sem uso de `any`).
* **Estilização e UI:** Tailwind CSS v4 + Shadcn UI + Radix UI + Lucide Icons.
* **Banco de Dados & ORM:** PostgreSQL hospedado no Neon Serverless, gerenciado via Prisma ORM com `@prisma/adapter-pg`.
* **Autenticação:** Clerk (gerenciamento seguro de sessões, login social, MFA e recuperação de senha).
* **Pagamentos do SaaS (Assinaturas):** Stripe Billing (Checkout Sessions, Customer Portal e Webhooks Idempotentes).
* **WhatsApp Automation:** Evolution API v2 (hospedada em VPS Oracle Cloud com PostgreSQL e Redis locais dedicados) + suporte nativo a Meta Cloud API Oficial.
* **E-mails Transacionais:** Resend API com suporte a templates responsivos em HTML.
* **Proteção Anti-Abuso:** Cloudflare Turnstile (captcha invisível) + Rate Limiting com sliding window persistido no banco.
* **Testes Automatizados:** Vitest (testes unitários e de integração de regras de negócio) + Playwright (E2E).

---

## 3. Estrutura de Pastas e Módulos

```
├── prisma/
│   └── schema.prisma            # Definição de todas as tabelas, enums e índices
├── public/                      # Imagens estáticas, logo oficial e mockups
├── scripts/                     # Scripts de estresse, auditoria e manutenção
├── src/
│   ├── app/                     # Rotas do Next.js (Páginas públicas, Painel e APIs)
│   │   ├── (publicas)/          # Landing page (/), Diretório (/profissionais), Perfil (/p/[slug]), Reserva (/reserva/[token])
│   │   ├── painel/              # Painel restrito do autônomo (/painel, /agenda, /servicos, /perfil, /assinatura, /integracoes)
│   │   ├── api/                 # Webhooks (Stripe, WhatsApp) e Cron Job de lembretes
│   │   └── layout.tsx           # Layout raiz com fontes (Archivo e Source Sans 3)
│   ├── componentes/             # Componentes visuais compartilhados e biblioteca Shadcn UI
│   ├── compartilhado/           # Infraestrutura comum (Prisma, Clerk, Rate Limit, Turnstile, Moeda, Tempo)
│   └── modulos/                 # Módulos de negócio com regras isoladas
│       ├── perfis/              # Gestão da identidade do profissional e busca no diretório
│       ├── servicos/            # Catálogo de serviços, preços, regras de sinal e duração
│       ├── agenda/              # Motor de slots, anti double-booking, reservas e finanças
│       ├── assinaturas/         # Planos (Mensal, Trimestral, Anual) e webhook Stripe
│       ├── integracoes/         # Bot WhatsApp (Evolution API / Meta API) e máquina de estados
│       ├── notificacoes/        # Lembretes automáticos 24h multicanal
│       └── avaliacoes/          # Avaliações com notas 1-5, comentários e denúncias
└── testes/                      # 44 testes unitários e de integração automatizados
```

---

## 4. Mapeamento Detalhado de Todos os Módulos e Funções

---

### 4.1. Módulo de Perfis Profissionais
📂 **Localização:** `src/modulos/perfis/`

Este módulo gerencia a conta do autônomo, sua página pública na internet (`/p/[slug]`) e a busca no diretório de profissionais (`/profissionais`).

#### Principais Funções e Server Actions (`acoes.ts`):

1. `obterMeuPerfilProfissionalAction()`:
   * **O que faz:** Identifica o usuário autenticado via Clerk e busca no banco o seu perfil profissional completo, incluindo dados de assinatura ativa e status do WhatsApp.
   * **Retorno:** Retorna o perfil completo ou informa que o usuário ainda precisa preencher seu cadastro inicial.

2. `salvarPerfilProfissionalAction(input)`:
   * **O que faz:** Cria ou atualiza as configurações do profissional:
     * Valida o `slug` único (ex: `rodrigo-tattoo`).
     * Salva nome, categoria/profissão (padrão ou personalizada), telefone WhatsApp, biografia, cidade, estado (sigla UF de 2 letras), fuso horário (padrão `America/Maceio`), antecedência mínima para agendar (minutos) e janela máxima de agendamento (dias).
     * Salva instruções de pagamento do Pix (ex: chave Pix e nome do titular).
     * Se for um cadastro novo, cria automaticamente as janelas de atendimento padrão de Segunda a Sexta (das 09:00 às 18:00) e concede **14 dias de teste grátis** no plano.

3. `obterPerfilPublicoAction(slug)`:
   * **O que faz:** Consulta pública sem autenticação que localiza o perfil de um profissional pelo seu link (`slug`).
   * **Regra de Negócio:** Apenas exibe o perfil se a assinatura estiver ativa ou no período de teste e se o profissional possuir pelo menos 1 serviço e 1 janela de atendimento configurada.

4. `buscarDiretorioAction(input)`:
   * **O que faz:** Mecanismo de busca do diretório público (`/profissionais`):
     * Filtro de categoria case-insensitive (funciona tanto para categorias padrão quanto para profissões novas digitadas livremente).
     * Filtro de cidade case-insensitive.
     * Busca por texto livre em `nomePublico`, `cidade`, `categoria` e `biografia`.
     * Paginação com contagem total de itens.

5. `obterCategoriasDiretorioAction()`:
   * **O que faz:** Combina a lista de categorias padrão do sistema com todas as novas profissões cadastradas dinamicamente pelos profissionais no banco, gerando os botões de filtro na interface.

---

### 4.2. Módulo de Serviços
📂 **Localização:** `src/modulos/servicos/`

Gerencia o catálogo de procedimentos oferecidos pelo profissional, incluindo precificação, tempos e regras de sinal.

#### Principais Funções e Server Actions (`acoes.ts`):

1. `listarMeusServicosAction()`:
   * **O que faz:** Retorna a lista completa de serviços do profissional logado (ativos e inativos), ordenados por data de criação.

2. `criarServicoAction(input)`:
   * **O que faz:** Cadastra um novo serviço validando:
     * Nome e descrição opcional.
     * Duração em minutos (ex: 30, 45, 60, 120 min).
     * Intervalo após o serviço (tempo de limpeza/descanso em minutos).
     * Preço total em centavos (evita erros de ponto flutuante).
     * **Regra de Cobrança:**
       * `PRESENCIAL`: Valor 100% pago no local no dia do atendimento.
       * `SINAL`: Exige pagamento antecipado de um valor fixo em Pix para confirmar a vaga.
       * `INTEGRAL_ANTECIPADO`: Exige pagamento do valor total em Pix para confirmar a vaga.
     * **Tipo de Local:** `ENDERECO_FIXO` (no estúdio), `DOMICILIO_CLIENTE` (a domicílio) ou `LOCAL_COMBINADO`.

3. `atualizarServicoAction(input)`:
   * **O que faz:** Atualiza os dados de um serviço existente pertencente ao profissional autenticado.

4. `alternarStatusServicoAction(id, ativo)`:
   * **O que faz:** Ativa ou pausa um serviço rapidamente com um clique (sem deletar o histórico de agendamentos passados).

5. `excluirServicoAction(id)`:
   * **O que faz:** Remove o serviço do catálogo caso não haja dependências conflitantes.

6. `listarServicosPublicosAction(slug)`:
   * **O que faz:** Lista os serviços ativos de um profissional para serem exibidos na tela de agendamento do cliente.

---

### 4.3. Módulo de Agenda e Reservas
📂 **Localização:** `src/modulos/agenda/`

Este é o **coração operacional do SaaS**. Ele calcula disponibilidades em tempo real, gerencia o ciclo de vida dos agendamentos e executa a proteção contra agendamentos simultâneos.

#### A) Motor de Cálculo de Horários Disponíveis (`regras.ts` / `consultas.ts`):
* **`consultarDisponibilidadePublicaAction(slug, data, servicoIds)`:**
  1. Identifica o dia da semana da data solicitada e busca as **Janelas de Atendimento** ativas do profissional (ex: Segunda das 09:00 às 12:00 e das 13:00 às 18:00).
  2. Soma a duração de todos os serviços selecionados pelo cliente mais o intervalo de descanso.
  3. Busca todas as reservas já existentes naquele dia (`CONFIRMADA`, `AGUARDANDO_CONFIRMACAO`, `AGUARDANDO_PAGAMENTO`).
  4. Busca todos os **Bloqueios de Agenda** manuais criados pelo profissional naquele período (ex: folga, almoço, médico).
  5. Aplica a regra de **Antecedência Mínima** (ex: não permitir agendar para daqui a 30 minutos se a antecedência mínima for de 2 horas).
  6. Gera e retorna uma grade limpa de horários livres exatamente onde o procedimento cabe sem colidir com nenhum outro compromisso.

#### B) Proteção Automática Anti Double-Booking (`acoes.ts` / `ciclo-reserva.ts`):
* **`criarReservaPublicaAction(input)`:**
  1. Valida a proteção anti-robô (Cloudflare Turnstile).
  2. Abre uma **transação serializada no PostgreSQL** com trava de linha (`FOR UPDATE`).
  3. Verifica novamente se o intervalo exato de tempo continua 100% livre.
  4. Se estiver ocupado, rejeita a operação imediatamente informando que outro cliente acabou de escolher o horário.
  5. Se estiver livre, cria o registro da `Reserva` gerando um **Token Público UUID** único (`/reserva/[token]`).
  6. Se o serviço exigir sinal Pix, coloca a reserva no estado `AGUARDANDO_PAGAMENTO` e define um tempo de expiração (ex: 30 minutos) para o cliente efetuar o Pix.
  7. Se for 100% presencial, coloca em `CONFIRMADA` ou `AGUARDANDO_CONFIRMACAO`.
  8. Cria o registro no histórico de auditoria (`HistoricoReserva`).

#### C) Ações do Cliente na Página da Reserva (`/reserva/[token]`):
* `consultarReservaPublicaAction(token)`: Carrega os detalhes do agendamento, status do pagamento, endereço e contador regressivo de expiração.
* `informarPagamentoPublicoAction(token)`: O cliente clica no botão "Já fiz o Pix" após realizar o pagamento, alterando o estado para `AGUARDANDO_CONFIRMACAO`.
* `solicitarAlteracaoPublicaAction(token, input)`: O cliente solicita cancelamento ou remarcação com justificativa.

#### D) Ações do Profissional no Painel (`/painel/agenda`):
* `confirmarReservaAction(id)`: Confirma o recebimento do Pix e garante o horário na agenda.
* `recusarReservaAction(id, motivo)`: Rejeita a reserva informando o motivo (o horário é liberado imediatamente).
* `concluirReservaAction(id)`: Marca o atendimento como finalizado com sucesso após a realização do serviço.
* `marcarNaoCompareceuAction(id)`: Registra que o cliente não compareceu (*no-show*).
* `decidirAlteracaoReservaAction(id, decisao)`: Aprova ou recusa uma solicitação de cancelamento/remarcação enviada pelo cliente.
* `salvarGradeAtendimentoAction(janelas)`: Define os dias da semana e horários de trabalho do profissional.
* `criarBloqueioAgendaAction(input)`: Cria um bloqueio temporário na agenda (ex: "Consulta médica", "Folga").
* `removerBloqueioAgendaAction(id)`: Remove um bloqueio de horário existente.
* `obterResumoFinanceiroAction(mes, ano)`: Calcula o resumo de caixa:
  * **Recebidos:** Total de sinais/pagamentos já confirmados no mês.
  * **Pendentes:** Valores de sinais aguardando confirmação.
  * **Previstos:** Total a receber no local no momento dos atendimentos confirmados.

---

### 4.4. Módulo de Assinaturas e Planos
📂 **Localização:** `src/modulos/assinaturas/`

Responsável pela monetização do SaaS, cobrança recorrente dos autônomos e integração com o Stripe.

#### Planos e Preços Configurados:
1. **Mensal:** R$ 39,90 / mês.
2. **Trimestral:** R$ 109,90 a cada 3 meses (Economia de 8%).
3. **Anual:** R$ 399,00 / ano (Economia de 17% — R$ 33,25/mês).
4. **Período de Teste:** 14 dias grátis para todo novo cadastro (`TESTE_ATIVO`).

#### Principais Funções e Server Actions (`acoes.ts`):
1. `obterMinhaAssinaturaAction()`:
   * Retorna o status da assinatura do profissional (`TESTE_ATIVO`, `ATIVA`, `PAGAMENTO_ATRASADO`, `CANCELAMENTO_AGENDADO`, `INATIVA`), dias restantes de teste e data de renovação.

2. `criarSessaoCheckoutAssinaturaAction(periodicidade)`:
   * Cria uma sessão segura no **Stripe Checkout** com o plano escolhido (Mensal, Trimestral ou Anual) e redireciona o autônomo para o pagamento com cartão de crédito ou boleto.

3. `criarSessaoPortalAssinaturaAction()`:
   * Gera uma URL temporária para o **Stripe Customer Portal**, permitindo ao autônomo atualizar o cartão de crédito, fazer upgrade de plano, baixar notas fiscais ou cancelar a assinatura de forma 100% autônoma.

4. `processarEventoStripe(evento)` (`processar-evento-stripe.ts`):
   * Processador idempotente que escuta os webhooks do Stripe (`/api/webhooks/stripe`) e atualiza o banco Neon automaticamente em caso de pagamento aprovado, renovação ou cancelamento.

---

### 4.5. Módulo de Integração WhatsApp
📂 **Localização:** `src/modulos/integracoes/whatsapp/`

Implementa o atendente virtual inteligente do AgendaJá, funcionando 24 horas por dia no WhatsApp do autônomo.

#### Arquitetura de Conexão:
* **Evolution API (Recomendada):** Permite conectar qualquer número de WhatsApp comum via leitura de QR Code na VPS Oracle.
* **Meta Cloud API Oficial:** Suporte nativo para números de WhatsApp Business Cloud da Meta com token de verificação.

#### Máquina de Estados do Atendente Virtual (`maquina-estados.ts`):
Quando um cliente envia uma mensagem para o WhatsApp do profissional, o bot responde automaticamente com um menu interativo e humanizado:

* **Menu Principal:**
  * Digite `1` ➔ **Ver Serviços e Preços:** Lista todos os procedimentos ativos com duração e valores.
  * Digite `2` ➔ **Agendar um Horário:** Envia o link direto da página pública do profissional (`https://agendaja.com.br/p/slug`).
  * Digite `3` ➔ **Consultar Agendamento:** Pede o código/telefone e informa o status do horário marcado.
  * Digite `0` ➔ **Falar com o Profissional:** Pausa o bot temporariamente para atendimento humano.

#### Confiabilidade e Deduplicação:
* Todas as mensagens recebidas gravam o identificador único (`WAMID`) na tabela `EventoWhatsAppRecebido`. Mensagens repetidas enviadas pela rede do WhatsApp são ignoradas (*Idempotência*), evitando mensagens duplicadas para o cliente.

---

### 4.6. Módulo de Notificações e Lembretes
📂 **Localização:** `src/modulos/notificacoes/`

Responsável por garantir que clientes e profissionais nunca esqueçam um atendimento agendado.

#### Funcionamento dos Lembretes de 24 Horas:
1. Ao criar e confirmar uma reserva, o sistema agenda automaticamente uma notificação na tabela `NotificacaoReserva` para ser disparada **24 horas antes do início do procedimento**.
2. **Execução Diária via Cron Job (`/api/cron/lembretes`):**
   * A Vercel chama o endpoint protegido por `CRON_SECRET` todos os dias.
   * O sistema busca todas as notificações pendentes cuja data de envio chegou.
   * Dispara um lembrete formatado no **WhatsApp do cliente** (via Evolution API).
   * Dispara um e-mail com design elegante no **E-mail do cliente** (via Resend).
   * Atualiza o estado da notificação para `ENVIADA` com registro de timestamp.

---

### 4.7. Módulo de Avaliações
📂 **Localização:** `src/modulos/avaliacoes/`

Permite que clientes avaliem os atendimentos recebidos, gerando prova social no perfil do autônomo.

#### Principais Funções e Server Actions (`acoes.ts`):
1. `listarAvaliacoesPublicasAction(slug)`: Retorna as avaliações públicas aprovadas do profissional com a média de estrelas (1.0 a 5.0) e a quantidade total.
2. `enviarAvaliacaoPublicaAction(input)`: Recebe uma nova avaliação com nota de 1 a 5, nome do autor e comentário, protegida por Cloudflare Turnstile.
3. `denunciarAvaliacaoPublicaAction(input)`: Permite denunciar avaliações com conteúdo impróprio ou spam, gerando um protocolo único e notificando o suporte.

---

### 4.8. Camada Compartilhada e Segurança
📂 **Localização:** `src/compartilhado/`

Contém os blocos fundamentais de infraestrutura reutilizados por todos os módulos:

1. **`prisma.ts`:** Instância singleton do Prisma Client utilizando `@prisma/adapter-pg` com pool de conexões otimizado para o Neon Serverless.
2. **`autenticacao.ts`:** Helpers de sessão do Clerk:
   * `obterUsuarioAutenticado()`: Retorna os dados da sessão atual ou `null`.
   * `exigirUsuarioAutenticado()`: Garante que o usuário está logado ou lança erro `NAO_AUTENTICADO`.
3. **`executar-action.ts`:** Wrapper padronizado para Server Actions que:
   * Valida os dados de entrada usando schemas **Zod**.
   * Captura exceções e erros de domínio e formata em uma resposta segura `{ sucesso: false, erro: { codigo, mensagem } }`.
4. **`limite-publico.ts` (Rate Limiting):**
   * Mecanismo de defesa contra ataques de negação de serviço e abuso de formulários públicos.
   * Cria contadores com janela deslizante no banco de dados (`ContadorLimitePublico`) usando hash seguro do IP de origem.
5. **`turnstile.ts`:** Valida os tokens do Cloudflare Turnstile no backend garantindo que a requisição partiu de um humano real.
6. **`moeda.ts` & `tempo.ts`:**
   * `formatarCentavosParaReal(centavos)`: Transforma valores numéricos inteiros em formato monetário BRL (ex: `3990` ➔ `R$ 39,90`).
   * Manipulação de fusos horários (`America/Maceio`, `America/Sao_Paulo`, etc.) convertendo horários locais para ISO 8601 em UTC antes de salvar no banco.

---

## 5. Mapeamento Completo de Telas e Rotas (Frontend)

| Rota | Descrição da Tela | Público / Privado |
| :--- | :--- | :--- |
| **`/`** | **Landing Page Oficial:** Hero section minimalista com proposta de valor, logo oficial, botões de CTA, 6 cards de recursos, tabela comparativa de planos (Mensal, Trimestral, Anual), depoimentos e rodapé. | Público |
| **`/profissionais`** | **Diretório Público:** Busca com debounce em tempo real, pílulas de categorias dinâmicas, filtro por cidade e cards de profissionais com avatar, nota média e link direto. | Público |
| **`/p/[slug]`** | **Página de Agendamento do Autônomo:** Perfil público completo com biografia, fotos, catálogo interativo de serviços (com seleção múltipla), calendário de datas, grade de horários livres, formulário com dados do cliente e instruções de Pix. | Público |
| **`/reserva/[token]`** | **Status da Reserva em Tempo Real:** Tela do cliente para acompanhar o agendamento, copiar a chave Pix, clicar em "Já fiz o Pix", visualizar endereço no mapa ou solicitar reagendamento/cancelamento. | Público |
| **`/painel`** | **Visão Geral do Painel:** Métricas do autônomo, próximos agendamentos do dia/semana, resumo financeiro (Recebido, Pendente, Previsto) e atalhos rápidos. | Privado (Profissional) |
| **`/painel/agenda`** | **Gestão de Horários & Calendário:** Visualização em lista e calendário de reservas, botões para confirmar Pix, recusar ou concluir reservas, e gerenciamento de bloqueios de folga. | Privado (Profissional) |
| **`/painel/servicos`** | **Catálogo de Procedimentos:** Cadastro, edição, alteração de preços, definição do valor do sinal Pix, tempo de intervalo e ativação/pausa de serviços. | Privado (Profissional) |
| **`/painel/perfil`** | **Configurações do Perfil:** Edição de nome público, slug personalizado, profissão/categoria personalizada, foto, WhatsApp, endereço, biografia e chave Pix. | Privado (Profissional) |
| **`/painel/assinatura`** | **Gerenciamento do Plano SaaS:** Exibição do status da assinatura, dias restantes de teste, seletor de planos (Mensal/Trimestral/Anual) e botão para gerenciar cartão no Stripe. | Privado (Profissional) |
| **`/painel/integracoes`** | **Conexão com WhatsApp:** Painel de controle do Bot do WhatsApp via Evolution API (com exibição de QR Code e status de conexão). | Privado (Profissional) |
| **`/entrar`** | **Login:** Tela de autenticação do Clerk integrada ao design system do SaaS. | Público |
| **`/cadastro`** | **Criar Conta:** Tela de cadastro de novos profissionais com 14 dias de teste grátis. | Público |

---

## 6. Mapeamento de Rotas de API e Webhooks (Backend)

### 1. Webhook do Stripe: `POST /api/webhooks/stripe`
* **Finalidade:** Receber notificações de eventos financeiros da Stripe em tempo real.
* **Segurança:** Valida a assinatura criptográfica (`stripe-signature`) usando a `STRIPE_WEBHOOK_SECRET`.
* **Eventos Processados:**
  * `checkout.session.completed`: Ativa a assinatura do profissional após o primeiro pagamento.
  * `customer.subscription.updated`: Atualiza o período de renovação ou altera o plano (Mensal/Trimestral/Anual).
  * `customer.subscription.deleted`: Desativa o perfil do profissional caso a assinatura seja cancelada.
  * `invoice.payment_failed`: Marca a assinatura como `PAGAMENTO_ATRASADO`.

### 2. Webhook do WhatsApp: `POST /api/webhooks/whatsapp`
* **Finalidade:** Receber mensagens enviadas pelos clientes no WhatsApp do autônomo.
* **Compatibilidade:** Suporta tanto o payload da **Evolution API (QR Code)** quanto da **Meta Cloud API Oficial**.
* **Processamento:** Identifica o remetente, consulta a sessão ativa, executa a máquina de estados (menus 1, 2, 3, 0) e envia a resposta de volta ao WhatsApp.

### 3. Cron de Lembretes Automáticos: `GET /api/cron/lembretes`
* **Finalidade:** Processar diariamente o disparo de lembretes de agendamentos das próximas 24 horas.
* **Segurança:** Requer cabeçalho `Authorization: Bearer <CRON_SECRET>`.
* **Execução:** Busca todas as notificações pendentes, envia mensagens no WhatsApp (via Evolution API) e e-mails (via Resend) e registra o status de entrega.

---

## 7. Modelo de Banco de Dados (Prisma Schema Completo)

O banco de dados relacional é estruturado em **16 tabelas principais** e **11 Enums**:

```mermaid
erDiagram
    PerfilProfissional ||--o{ Servico : possui
    PerfilProfissional ||--o{ JanelaAtendimento : define
    PerfilProfissional ||--o{ BloqueioAgenda : bloqueia
    PerfilProfissional ||--o{ Reserva : recebe
    PerfilProfissional ||--o{ Avaliacao : recebe
    PerfilProfissional ||--o| Assinatura : possui
    PerfilProfissional ||--o| IntegracaoWhatsApp : conecta

    Reserva ||--o{ ItemServicoReserva : contem
    Reserva ||--o{ HistoricoReserva : audita
    Reserva ||--o{ SolicitacaoAlteracaoReserva : solicita
    Reserva ||--o{ NotificacaoReserva : agenda

    NotificacaoReserva ||--o{ EntregaNotificacao : entrega
    Avaliacao ||--o{ DenunciaAvaliacao : denuncia
    IntegracaoWhatsApp ||--o{ SessaoWhatsApp : mantem
    IntegracaoWhatsApp ||--o{ EventoWhatsAppRecebido : recebe
    IntegracaoWhatsApp ||--o{ EntregaMensagemWhatsApp : envia
```

### Principais Modelos do Banco:
1. **`PerfilProfissional`:** Conta do autônomo, slug único, bio, categoria, chave Pix e configurações de agendamento.
2. **`Servico`:** Procedimentos oferecidos, duração, tempo de descanso, preço em centavos e regras de sinal.
3. **`JanelaAtendimento`:** Grade semanal recorrente de atendimento (dia da semana, horário inicial e final em minutos).
4. **`BloqueioAgenda`:** Intervalos específicos em que o profissional não atende (folgas, feriados).
5. **`Reserva`:** Agendamento ligando cliente, serviços, horário de início/fim, valor de sinal Pix, token público e estado.
6. **`HistoricoReserva`:** Trilha de auditoria registrando cada mudança de estado da reserva com ator e motivo.
7. **`ItemServicoReserva`:** Snapshot dos serviços contratados no momento do agendamento (preserva preços históricos).
8. **`Assinatura`:** Controle da mensalidade do autônomo junto ao SaaS (Trial de 14 dias, IDs do Stripe, status de renovação).
9. **`IntegracaoWhatsApp` & `SessaoWhatsApp`:** Estado de conexão da Evolution API e contexto da conversa do cliente com o bot.
10. **`NotificacaoReserva` & `EntregaNotificacao`:** Fila de lembretes automáticos de 24h com controle de tentativas e canais.
11. **`ContadorLimitePublico`:** Tabela de rate limiting persistido para evitar ataques e abusos nas rotas abertas.

---

## 8. Mecanismos Críticos de Segurança e Confiabilidade

1. **Garantia Anti Double-Booking:**
   * Utilização de transações ACID com bloqueio pessimista (`FOR UPDATE`) no PostgreSQL. Mesmo sob estresse extremo de 30 a 50 clientes disputando o mesmo segundo, o sistema garante matematicamente que apenas 1 reserva é aceita e as demais são rejeitadas de forma controlada.
2. **Idempotência de Webhooks:**
   * Webhooks da Stripe e do WhatsApp possuem deduplicação por chave (`id` do evento Stripe e `wamid` do WhatsApp), impedindo que instabilidades de rede gerem cobranças duplicadas ou mensagens repetidas.
3. **Isolamento de Recursos e Custos:**
   * O banco de dados do WhatsApp (Evolution API) roda dentro da VPS gratuita da Oracle Cloud, garantindo que o Neon Serverless do SaaS durma quando não houver agendamentos, mantendo o consumo mensal de computação próximo a zero.
4. **Armazenamento Financeiro Seguro:**
   * Todos os preços e cobranças são manipulados internamente em números inteiros de **centavos** (ex: R$ 39,90 = `3990`), eliminando qualquer risco de inconsistência por arredondamento de float em JavaScript.

---

## 🎯 Conclusão

O **AgendaJá** é um sistema completo, robusto, testado e pronto para operação comercial em larga escala. Toda a arquitetura foi desenhada com foco em **alta confiabilidade, baixo custo operacional e facilidade absoluta de uso para o autônomo**.
