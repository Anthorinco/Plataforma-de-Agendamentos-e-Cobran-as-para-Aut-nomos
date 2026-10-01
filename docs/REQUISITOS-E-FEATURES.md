# Levantamento de Requisitos e Features — AgendaJá

Este documento consolida a especificação funcional e não-funcional do **AgendaJá**, plataforma SaaS de agendamento online, gestão de atendimentos e automação de mensagens para profissionais autônomos e pequenos negócios (barbearias, clínicas, estúdios de beleza, consultorias, serviços domiciliares).

---

## 1. Visão Geral e Perfis de Acesso (Personas)

O ecossistema é centrado no profissional autônomo, oferecendo uma experiência pública sem atrito para o cliente final e uma suíte administrativa ágil para o prestador de serviços.

### Personas

| Perfil | Descrição | Meios de Acesso |
| :--- | :--- | :--- |
| **Profissional Autônomo** (Prestador) | Usuário autenticado que gerencia seu catálogo de serviços, janelas de atendimento, bloqueios na agenda, visualização de reservas, dados de clientes e integrações (WhatsApp, Assinatura). | Painel Web Autenticado (`/painel`, `/painel/agenda`, `/painel/servicos`, etc.). Autenticado via Clerk. |
| **Cliente Final** (Consumidor) | Usuário público que acessa a página do profissional, escolhe serviços combinados, seleciona data/hora e reserva. Não exige cadastro prévio para agendar. | Página Pública (`/p/[slug]`), Acompanhamento via Token UUID (`/reserva/[token]`) e Bot Interativo no WhatsApp. |
| **Sistema / Robôs Automatizados** | Rotinas agendadas (Cron) e processadores de webhooks externos para orquestração assíncrona de eventos. | `/api/cron/lembretes`, `/api/webhooks/mercadopago`, `/api/webhooks/whatsapp`, `/api/webhooks/clerk`. |

---

## 2. Requisitos Funcionais (RF)

### 2.1. Módulo de Perfis Profissionais e Diretório Público

- **RF-01 — Criação e Onboarding do Perfil:** O profissional autenticado via Clerk deve criar seu perfil configurando nome público, slug exclusivo para URL pública (`/p/[slug]`), categoria de atuação, cidade e estado (UF).
- **RF-02 — Customização Visual da Marca:** O profissional pode escolher uma cor de destaque para seu perfil público a partir de presets pré-definidos ou definir uma cor hexadecimal personalizada (`corDestaquePersonalizada`).
- **RF-03 — Identidade e Contato:** O perfil suporta foto de exibição, biografia resumida, telefone com WhatsApp (formato E.164), link do perfil do Instagram e endereço físico completo (quando houver local fixo).
- **RF-04 — Configuração de Janela Temporal:** O perfil deve definir o fuso horário IANA de operação (padrão `America/Maceio`), o tempo mínimo de antecedência para reservas (ex: 30 minutos) e o limite máximo futuro de agendamento em dias (janela de agendamento, padrão 60 dias).
- **RF-05 — Diretório Público e Busca:** O sistema deve disponibilizar um diretório aberto (`/profissionais`) permitindo busca textual por nome, categoria e filtro geográfico (cidade e UF).
- **RF-06 — Exclusão Segura da Conta:** O profissional pode solicitar a exclusão integral do seu perfil. O sistema deve limpar registros associados em cascata e liberar temporariamente a trava de histórico imutável via sessão de banco segura.

### 2.2. Módulo de Serviços e Ofertas

- **RF-07 — Catálogo de Serviços:** O profissional pode cadastrar múltiplos serviços definindo nome, descrição detalhada, duração estimada em minutos e preço em centavos de Real (`DinheiroCentavos`).
- **RF-08 — Intervalo de Higienização/Pausa:** Cada serviço pode estipular um intervalo pós-atendimento em minutos (`intervaloAposMinutos`), que bloqueia a agenda após o término para descanso, limpeza ou deslocamento.
- **RF-09 — Modalidade de Localização:** Cada serviço deve ser classificado quanto ao local de execução:
  - `ENDERECO_FIXO`: no espaço físico do profissional.
  - `DOMICILIO_CLIENTE`: atendimento na casa/trabalho do cliente.
  - `LOCAL_COMBINADO`: combinado caso a caso.
- **RF-10 — Regras de Cobrança do Serviço:** Cada serviço estabelece sua política de recebimento:
  - `PRESENCIAL`: pagamento total no momento da realização do serviço.
  - `SINAL`: exigência de adiantamento parcial fixo em centavos (`valorSinalCentavos`) para confirmar a vaga.
  - `INTEGRAL_ANTECIPADO`: pagamento de 100% do valor no ato do agendamento.
- **RF-11 — Agrupamento e Ativação:** O profissional pode ativar ou inativar serviços instantaneamente sem excluir o histórico de agendamentos passados.

### 2.3. Módulo de Agenda e Cálculo de Disponibilidade

- **RF-12 — Janelas Semanais de Atendimento:** O profissional define suas faixas regulares de trabalho por dia da semana (0 = Domingo a 6 = Sábado), com horário de início e fim calculados em minutos desde a 00:00 (ex: 08:00 = 480 min, 18:00 = 1080 min). Suporta múltiplos turnos no mesmo dia.
- **RF-13 — Bloqueios Pontuais da Agenda:** O profissional pode criar bloqueios em períodos específicos (data/hora início e data/hora fim) com justificativa opcional (ex: folga, médico, férias, manutenção).
- **RF-14 — Cálculo Dinâmico de Slots Disponíveis:** O motor de agendamento deve calcular em tempo real os horários livres para uma data selecionada:
  - Respeitando as janelas ativas daquele dia da semana.
  - Subtraindo bloqueios manuais existentes.
  - Subtraindo reservas existentes em estados ativos (`AGUARDANDO_PAGAMENTO`, `AGUARDANDO_CONFIRMACAO`, `CONFIRMADA`, `ALTERACAO_SOLICITADA`).
  - Considerando a soma da duração de todos os serviços selecionados mais os intervalos pós-atendimento.
  - Respeitando o fuso horário oficial configurado no perfil.
  - Excluindo slots que violem a regra de antecedência mínima em relação ao momento atual.

### 2.4. Módulo de Agendamento Público e Ciclo de Vida da Reserva

- **RF-15 — Seleção Multi-Serviços:** O cliente pode selecionar mais de um serviço simultaneamente no perfil público. O sistema calcula a duração total combinada, o valor global e o montante antecipado requerido.
- **RF-16 — Dados do Cliente e Verificação Antispam:** Para reservar, o cliente informa nome completo, e-mail e telefone celular/WhatsApp. A submissão é protegida por validação de captcha Cloudflare Turnstile e controle de taxa por IP/Fingerprint.
- **RF-17 — Prevenção de Conflitos e Duplicidade:** O agendamento é atômico. Possui verificação de sobreposição via restrição PostgreSQL `EXCLUDE` e chave de idempotência originada no formulário para impedir duplo clique.
- **RF-18 — Máquina de Estados da Reserva:** A reserva percorre estados estritos e bem definidos:
  - `AGUARDANDO_PAGAMENTO`: criado quando o serviço exige sinal ou pagamento integral antecipado.
  - `AGUARDANDO_CONFIRMACAO`: aguarda aceite manual do profissional ou validação de comprovante.
  - `CONFIRMADA`: horário garantido na agenda.
  - `ALTERACAO_SOLICITADA`: cliente ou profissional solicitou mudança de data/hora ou cancelamento.
  - `RECUSADA`: profissional recusou o pedido de agendamento (com justificativa obrigatória).
  - `CANCELADA`: agendamento cancelado por iniciativa do cliente, profissional ou expiração.
  - `EXPIRADA`: tempo limite de pagamento ou confirmação esgotado pelo sistema.
  - `CONCLUIDA`: atendimento prestado com sucesso.
  - `NAO_COMPARECEU`: cliente ausente (no-show) registrado pelo profissional.
- **RF-19 — Página de Acompanhamento Pública:** Toda reserva gera um identificador seguro UUID (`tokenPublico`). O cliente pode acessar `/reserva/[token]` a qualquer momento para ver o status, instruções de pagamento, dados do profissional e solicitar alterações.
- **RF-20 — Informar Pagamento Antecipado:** Quando a reserva estiver em `AGUARDANDO_PAGAMENTO`, o cliente pode marcar "Já realizei o pagamento/Pix" na página de acompanhamento, transitando o estado para `AGUARDANDO_CONFIRMACAO`.
- **RF-21 — Confirmação e Quitação Presencial:** O profissional pode marcar no painel o recebimento presencial dos valores restantes (`pagamentoPresencialConfirmado`).
- **RF-22 — Histórico Imutável de Auditoria:** Toda e qualquer transição de estado da reserva deve gravar um registro na tabela `HistoricoReserva` contendo estado anterior, novo estado, autor da transição (`CLIENTE`, `PROFISSIONAL`, `SISTEMA`, `WHATSAPP`), motivo e timestamp UTC.
- **RF-23 — Solicitações de Alteração e Remarcação:** O cliente pode solicitar remarcação para uma nova data/hora ou cancelamento. O profissional analisa o pedido pelo painel e aprova ou recusa com justificativa.
- **RF-24 — Exportação da Agenda:** O profissional autenticado pode exportar todos os agendamentos de um período em arquivo CSV estruturado via `/api/painel/agenda.csv`.

### 2.5. Módulo de Gestão de Clientes

- **RF-25 — Carteira Automática de Clientes:** Toda reserva vincula o cliente ao profissional (`ClienteProfissional`) unicamente pelo número de WhatsApp.
- **RF-26 — Histórico e Notas Privadas:** O profissional pode acessar no painel a ficha do cliente com todos os atendimentos prestados, total gasto, ausências e adicionar anotações internas confidenciais (ex: preferências, alergias, restrições).

### 2.6. Módulo de Mensageria e WhatsApp

- **RF-27 — Conexão de Instância:** O profissional pode conectar seu próprio número de WhatsApp ao sistema através da leitura de QR Code gerado via integração com a Evolution API.
- **RF-28 — Fila de Notificações Transacional (Outbox):** Quando uma reserva é criada ou alterada, o sistema gera registros persistentes em `NotificacaoReserva` e `EntregaNotificacao`.
- **RF-29 — Disparos Imediatos:** Eventos críticos (nova reserva para o profissional, confirmação/recusa para o cliente) disparam tentativas imediatas na criação da transação sem bloquear a resposta HTTP.
- **RF-30 — Lembretes Automáticos:** O sistema orquestra o envio de 2 lembretes preventivos via cron job (`/api/cron/lembretes`):
  - Lembrete de 24 horas antes do início da reserva.
  - Lembrete de 2 horas antes do início da reserva.
- **RF-31 — Bot Interativo e Respostas por WhatsApp:** Mensagens recebidas no WhatsApp conectado são processadas por webhook (`/api/webhooks/whatsapp`). O cliente pode interagir via bot para confirmar presença ("1 - Confirmar", "2 - Cancelar"), atualizando a reserva e o histórico com ator `WHATSAPP`.
- **RF-32 — Resiliência de Entrega:** Falhas temporárias de envio no WhatsApp entram em reprocessamento automático com número limitado de tentativas e bloqueio temporário (*exponential backoff*).

### 2.7. Módulo de Assinaturas SaaS (Monetização do Produto)

- **RF-33 — Período de Testes (Trial Gratuito):** Ao cadastrar o perfil, o profissional recebe automaticamente 7 dias de avaliação gratuita com acesso irrestrito às funcionalidades (`TESTE_ATIVO`).
- **RF-34 — Integração Mercado Pago:** O profissional pode assinar o plano recorrente do AgendaJá via Mercado Pago (checkout de assinatura com suporte a Cartão de Crédito e Pix Recorrente).
- **RF-35 — Processamento de Webhooks de Assinatura:** O sistema recebe eventos de pagamento/assinatura do Mercado Pago em `/api/webhooks/mercadopago`, autenticando a assinatura HMAC, garantindo idempotência e atualizando o status (`ATIVA`, `PAGAMENTO_ATRASADO`, `CANCELAMENTO_AGENDADO`, `INATIVA`).
- **RF-36 — Bloqueio por Inadimplência:** Perfis com assinatura `INATIVA` têm o acesso à criação de novos serviços e agendamentos públicos bloqueados até a regularização.

### 2.8. Módulo de Avaliações e Denúncias

- **RF-37 — Avaliação Pós-Atendimento:** Clientes que concluíram um atendimento (`CONCLUIDA`) podem submeter uma avaliação pública com nota de 1 a 5 estrelas e depoimento escrito.
- **RF-38 — Avaliação Única por Reserva:** Uma reserva permite estritamente uma única avaliação (`reservaId` único), impedindo inflação artificial de reputação.
- **RF-39 — Denúncia de Avaliação Abusiva:** O profissional ou visitantes podem denunciar comentários caluniosos ou ofensivos. A denúncia gera um protocolo rastreável UUID e é enfileirada para moderação da equipe de suporte.

---

## 3. Requisitos Não-Funcionais (RNF)

| Identificador | Categoria | Descrição |
| :--- | :--- | :--- |
| **RNF-01** | **Concorrência e Integridade de Dados** | Concorrência estrita no agendamento garantida no nível de banco via **PostgreSQL `EXCLUDE USING GIST`** sobre intervalo temporal (`tsrange`), impedindo reservas sobrepostas no mesmo perfil profissional mesmo em disparos simultâneos. |
| **RNF-02** | **Segurança e Autenticação** | Autenticação gerenciada via Clerk com JWT/OAuth. Headers de segurança estritos aplicados no proxy/middleware (`Content-Security-Policy` estrita com nonces, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`). |
| **RNF-03** | **Integridade de Webhooks** | Todos os endpoints de webhook (`/api/webhooks/mercadopago`, `/api/webhooks/whatsapp`, `/api/webhooks/clerk`) exigem assinatura criptográfica (HMAC-SHA256) no payload antes de qualquer processamento de negócio. |
| **RNF-04** | **Proteção Antispam e Rate Limiting** | Validação server-side de tokens Cloudflare Turnstile em ações públicas. Tabela persistente `ContadorLimitePublico` com bloqueio por ação e hash de origem (IP + User-Agent mascarados) com expiração TTL. |
| **RNF-05** | **Imutabilidade e Auditoria** | Tabela `HistoricoReserva` protegida por trigger PL/pgSQL que bloqueia `UPDATE` e `DELETE`. Exclusão permitida exclusivamente sob parâmetro local de sessão de banco (`app.permitir_exclusao_historico = 'true'`) no caso de exclusão da conta do profissional. |
| **RNF-06** | **Fuso Horário e Precisão Temporal** | Todas as datas e horas persistidas no banco utilizam `TIMESTAMPTZ(3)` em UTC. Operações de cálculo de slots e apresentação convertem estritamente para o timezone IANA configurado no perfil (`America/Maceio` por padrão). |
| **RNF-07** | **Arquitetura e Performance** | Monólito Next.js 16 (App Router) e React 19. Páginas públicas renderizadas no servidor com cache ISR/SSR e revalidação seletiva via Server Actions. Banco de dados PostgreSQL hospedado no Neon Serverless com pool de conexões otimizado. |
| **RNF-08** | **Resiliência de Mensageria** | Padrão Outbox transacional para envio de WhatsApp. Falhas no provedor não derrubam a transação de agendamento; notificações agendadas e mensagens pendentes são processadas e recuperadas via rotina cron com retries e backoff exponencial. |
| **RNF-09** | **Privacidade e LGPD** | Separação lógica total dos dados entre profissionais. Dados de clientes não são expostos entre perfis distintos. Telefones normalizados e identificadores sensíveis protegidos contra indexação pública indiscriminada. |

---

## 4. Regras de Negócio Críticas (RN)

- **RN-01 (Duração Combinada):** Na seleção de múltiplos serviços para uma única reserva, a duração total é a soma aritmética das durações individuais, acrescida do maior intervalo pós-atendimento entre os serviços selecionados.
- **RN-02 (Antecedência de Agendamento):** Nenhum agendamento pode ser iniciado em horário anterior a: `Agora + antecedenciaMinimaMinutos` do perfil profissional.
- **RN-03 (Janela Futura de Agendamento):** O cliente não pode selecionar datas além de `Hoje + janelaAgendamentoDias` do perfil profissional (padrão 60 dias).
- **RN-04 (Expiração de Reservas Não Pagas):** Reservas que exigem pagamento antecipado (sinal ou integral) recebem um timestamp `expiraEm`. Caso o pagamento não seja informado até o vencimento, o cron ou o motor de disponibilidade marca a reserva como `EXPIRADA`.
- **RN-05 (Idempotência no Agendamento):** Toda submissão do formulário público gera um UUID de idempotência (`chaveIdempotenciaOrigem`). Requisições com a mesma chave retornam a reserva existente sem gerar novo registro nem duplicar slots.
- **RN-06 (Transições de Estado Permitidas):**
  - `AGUARDANDO_PAGAMENTO` → `AGUARDANDO_CONFIRMACAO`, `EXPIRADA`, `CANCELADA`.
  - `AGUARDANDO_CONFIRMACAO` → `CONFIRMADA`, `RECUSADA`, `CANCELADA`.
  - `CONFIRMADA` → `ALTERACAO_SOLICITADA`, `CANCELADA`, `CONCLUIDA`, `NAO_COMPARECEU`.
  - `ALTERACAO_SOLICITADA` → `CONFIRMADA` (se aprovada alteração), `CANCELADA` (se aprovado cancelamento), retorno ao estado anterior se recusada a proposta.
  - `CONCLUIDA`, `CANCELADA`, `RECUSADA`, `EXPIRADA`, `NAO_COMPARECEU` são estados terminais.
- **RN-07 (Bloqueio de Agenda por Assinatura Vencida):** Quando o perfil atinge o estado de assinatura `INATIVA` (pós-trial ou pós-inadimplência), o perfil público exibe mensagem de indisponibilidade temporária para novos agendamentos, mantendo acesso de leitura ao painel.
- **RN-08 (Validação de Avaliações):** Uma avaliação só pode ser criada se a reserva associada estiver no estado `CONCLUIDA` e se ainda não existir nenhuma avaliação atrelada àquele `reservaId`.
