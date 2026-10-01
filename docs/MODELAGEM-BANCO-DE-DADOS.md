# Modelagem do Banco de Dados — AgendaJá

Este documento detalha a arquitetura de persistência, modelo relacional, dicionário de dados, enums, restrições e triggers avançadas do **AgendaJá**.

---

## 1. Visão Geral da Arquitetura de Dados

- **SGBD:** PostgreSQL (instância em nuvem Neon Serverless com connection pooling).
- **ORM / Mapeador Relacional:** Prisma 7 com adapter de conexão nativo.
- **Convenção Temporal:** Todas as datas e timestamps são armazenadas com precisão de milissegundos e fuso horário em UTC (`TIMESTAMPTZ(3)`). As conversões para horários locais de atendimento são realizadas dinamicamente com base no `fusoHorario` do profissional (`America/Maceio` por padrão).
- **Convenção Financeira:** Todos os valores monetários são estritamente representados em inteiros na menor fração da moeda (centavos de Real, ex: R$ 50,00 = `5000`), evitando qualquer erro de precisão de ponto flutuante.
- **Chaves Primárias e Identificadores:** Identificadores internos utilizam **CUID** (ordenáveis e seguros para distribuição) e identificadores públicos de rastreamento utilizam **UUIDv4** (`tokenPublico`, protocolos de denúncia, etc.).

---

## 2. Diagrama Entidade-Relacionamento (ERD)

```mermaid
erDiagram
    PerfilProfissional ||--o{ Servico : "oferece"
    PerfilProfissional ||--o{ JanelaAtendimento : "estabelece"
    PerfilProfissional ||--o{ BloqueioAgenda : "bloqueia"
    PerfilProfissional ||--o{ Reserva : "recebe"
    PerfilProfissional ||--o{ ClienteProfissional : "cadastra"
    PerfilProfissional ||--o{ Avaliacao : "recebe"
    PerfilProfissional ||--o| Assinatura : "possui"
    PerfilProfissional ||--o| IntegracaoWhatsApp : "conecta"

    Servico ||--o{ ItemServicoReserva : "compoe"

    Reserva ||--|{ ItemServicoReserva : "contem"
    Reserva ||--o{ HistoricoReserva : "audita"
    Reserva ||--o{ SolicitacaoAlteracaoReserva : "solicita"
    Reserva ||--o{ NotificacaoReserva : "dispara"
    Reserva ||--o| Avaliacao : "avalia"

    Avaliacao ||--o{ DenunciaAvaliacao : "recebe"

    NotificacaoReserva ||--o{ EntregaNotificacao : "despacha"

    IntegracaoWhatsApp ||--o{ SessaoWhatsApp : "mantem"
    IntegracaoWhatsApp ||--o{ EventoWhatsAppRecebido : "ingere"
    IntegracaoWhatsApp ||--o{ EntregaMensagemWhatsApp : "envia"

    EventoWhatsAppRecebido ||--o| EntregaMensagemWhatsApp : "origina"

    PerfilProfissional {
        string id PK "cuid"
        string clerkUsuarioId UK
        string slug UK
        string nomePublico
        string categoria
        string biografia
        string fotoUrl
        string corDestaque
        boolean corDestaquePersonalizada
        string telefoneWhatsapp
        string instagram
        string enderecoCompleto
        string instrucoesCobrancaExterna
        string cidade
        string estado "char(2)"
        string fusoHorario
        int antecedenciaMinimaMinutos
        int janelaAgendamentoDias
        timestamptz criadoEm
        timestamptz atualizadoEm
    }

    Servico {
        string id PK "cuid"
        string perfilProfissionalId FK
        string nome
        string descricao
        int duracaoMinutos
        int intervaloAposMinutos
        int precoCentavos
        RegraCobranca regraCobranca
        int valorSinalCentavos
        TipoLocal tipoLocal
        boolean ativo
        timestamptz criadoEm
        timestamptz atualizadoEm
    }

    ClienteProfissional {
        string id PK "cuid"
        string perfilProfissionalId FK
        string telefoneWhatsapp
        string observacoes
        timestamptz atualizadoEm
    }

    JanelaAtendimento {
        string id PK "cuid"
        string perfilProfissionalId FK
        int diaDaSemana "0 a 6"
        int inicioMinutos "minutos do dia"
        int fimMinutos "minutos do dia"
        timestamptz criadoEm
        timestamptz atualizadoEm
    }

    BloqueioAgenda {
        string id PK "cuid"
        string perfilProfissionalId FK
        timestamptz inicio
        timestamptz fim
        string motivo
        timestamptz criadoEm
    }

    Reserva {
        string id PK "cuid"
        string tokenPublico UK "uuid"
        string chaveIdempotenciaOrigem UK
        string perfilProfissionalId FK
        string clienteClerkUsuarioId
        string clienteNome
        string clienteEmail
        string clienteTelefoneWhatsapp
        EstadoReserva estado
        timestamptz inicio
        timestamptz fim
        string observacoes
        int precoTotalCentavos
        int valorAntecipadoCentavos
        string instrucoesCobrancaExterna
        timestamptz pagamentoInformadoEm
        timestamptz pagamentoConfirmadoEm
        boolean pagamentoPresencialConfirmado
        timestamptz expiraEm
        string motivoRecusa
        timestamptz criadoEm
        timestamptz atualizadoEm
    }

    ItemServicoReserva {
        string id PK "cuid"
        string reservaId FK
        string servicoId FK
        string nome
        int duracaoMinutos
        int intervaloAposMinutos
        int precoCentavos
        RegraCobranca regraCobranca
        int valorSinalCentavos
        TipoLocal tipoLocal
        int ordem
    }

    HistoricoReserva {
        string id PK "cuid"
        string reservaId FK
        EstadoReserva estadoAnterior
        EstadoReserva estadoNovo
        AtorTransicaoReserva ator
        string motivo
        string correlacaoId
        timestamptz criadoEm
    }

    SolicitacaoAlteracaoReserva {
        string id PK "cuid"
        string reservaId FK
        TipoAlteracaoReserva tipo
        string motivo
        timestamptz novoInicio
        EstadoReserva estadoAnterior
        EstadoSolicitacaoAlteracao estado
        string motivoDecisao
        timestamptz solicitadaEm
        timestamptz decididaEm
    }

    Assinatura {
        string id PK "cuid"
        string perfilProfissionalId FK,UK
        string mercadoPagoPayerId
        string mercadoPagoPreapprovalId UK
        EstadoAssinatura estado
        timestamptz inicioTeste
        timestamptz fimTeste
        timestamptz fimPeriodoAtual
        string ultimoEventoMercadoPagoId
        timestamptz ultimoEventoMercadoPagoCriadoEm
        timestamptz criadoEm
        timestamptz atualizadoEm
    }

    EventoMercadoPagoRecebido {
        string id PK
        string tipo
        string objetoId
        timestamptz criadoMercadoPagoEm
        EstadoEventoMercadoPago estado
        int tentativas
        timestamptz bloqueadoAte
        string erroCodigo
        timestamptz recebidoEm
        timestamptz processadoEm
    }

    Avaliacao {
        string id PK "cuid"
        string perfilProfissionalId FK
        string reservaId FK,UK
        string nomeAutor
        int nota "1 a 5"
        string comentario
        timestamptz publicadaEm
    }

    DenunciaAvaliacao {
        string id PK "cuid"
        string protocolo UK "uuid"
        string chaveIdempotencia UK
        string avaliacaoId FK
        string origemHash
        string emailContato
        string motivo
        EstadoEntregaNotificacao notificacaoSuporteEstado
        int notificacaoTentativas
        timestamptz notificacaoBloqueadoAte
        timestamptz recebidaEm
    }

    NotificacaoReserva {
        string id PK "cuid"
        string chaveIdempotencia UK
        string reservaId FK
        TipoNotificacao tipo
        EstadoNotificacao estado
        timestamptz agendadaPara
        timestamptz criadaEm
    }

    EntregaNotificacao {
        string id PK "cuid"
        string notificacaoReservaId FK
        CanalNotificacao canal
        EstadoEntregaNotificacao estado
        int tentativas
        timestamptz proximaTentativaEm
        timestamptz bloqueadoAte
        string identificadorExterno
        timestamptz enviadaEm
        string erroCodigo
        timestamptz criadaEm
        timestamptz atualizadaEm
    }

    ContadorLimitePublico {
        string id PK "cuid"
        AcaoPublica acao
        string origemHash
        timestamptz janelaInicio
        int quantidade
        timestamptz expiraEm
        timestamptz atualizadoEm
    }

    IntegracaoWhatsApp {
        string id PK "cuid"
        string perfilProfissionalId FK,UK
        string nomeInstancia UK
        string numeroConectado
        string codigoAtivacaoPublico UK
        string segredoWebhookHash "char(64)"
        EstadoConexaoWhatsApp estado
        boolean botAtivo
        timestamptz ultimaVerificacaoEm
        timestamptz ultimoFuncionamentoEm
        string erroCodigo
        timestamptz riscoNumeroPessoalAceitoEm
        timestamptz criadoEm
        timestamptz atualizadoEm
    }

    SessaoWhatsApp {
        string id PK "cuid"
        string integracaoWhatsAppId FK
        string numeroTelefone
        string etapa
        json dadosTemporarios
        timestamptz ativadaEm
        timestamptz expiraEm
        timestamptz criadoEm
        timestamptz atualizadoEm
    }

    EventoWhatsAppRecebido {
        string id PK "cuid"
        string integracaoWhatsAppId FK
        string mensagemId
        EstadoEventoWhatsApp estado
        int tentativas
        timestamptz bloqueadoAte
        string erroCodigo
        timestamptz recebidoEm
        timestamptz processadoEm
    }

    EntregaMensagemWhatsApp {
        string id PK "cuid"
        string chaveIdempotencia UK
        string integracaoWhatsAppId FK
        string eventoWhatsAppRecebidoId FK,UK
        string numeroTelefone
        string texto
        EstadoEntregaNotificacao estado
        int tentativas
        timestamptz proximaTentativaEm
        timestamptz bloqueadoAte
        string identificadorExterno
        string erroCodigo
        timestamptz criadaEm
        timestamptz enviadaEm
    }
```

---

## 3. Dicionário de Dados por Domínio

### 3.1. Domínio: Profissionais e Disponibilidade

#### Tabela `PerfilProfissional`
Armazena a entidade raiz do profissional e suas configurações operacionais.
- `id` (String, PK, CUID): Identificador interno.
- `clerkUsuarioId` (String, UK): Vínculo com a autenticação Clerk.
- `slug` (String, UK): Identificador único da URL pública (`/p/[slug]`).
- `nomePublico` (String): Nome comercial ou pessoal exibido aos clientes.
- `categoria` (String): Segmento de mercado (ex: "Barbearia", "Estética").
- `biografia` (String, Opcional): Descrição textual sobre o profissional e sua experiência.
- `fotoUrl` (String, Opcional): URL da foto de perfil ou logotipo.
- `corDestaque` (String, Default `#D97706`): Código de cor hexadecimal base da identidade visual.
- `corDestaquePersonalizada` (Boolean, Default `false`): Flag que indica se o profissional optou por definir um HEX livre ao invés de usar presets da plataforma.
- `telefoneWhatsapp` (String): Telefone de contato institucional formatado E.164.
- `instagram` (String, Opcional): Handle ou link da conta no Instagram.
- `enderecoCompleto` (String, Opcional): Localização física do espaço de atendimento.
- `instrucoesCobrancaExterna` (String, Opcional): Instruções para pagamento (ex: Chave Pix, nome do titular, dados bancários).
- `cidade` (String) e `estado` (String, Char(2)): Localização geográfica.
- `fusoHorario` (String, Default `America/Maceio`): Timezone IANA operacional do profissional.
- `antecedenciaMinimaMinutos` (Int, Default `30`): Antecedência mínima requerida para agendamento.
- `janelaAgendamentoDias` (Int, Default `60`): Quantidade máxima de dias no futuro liberada para reservas.

#### Tabela `JanelaAtendimento`
Faixas regulares de trabalho configuradas pelo profissional.
- `diaDaSemana` (Int): Dia da semana de 0 (Domingo) a 6 (Sábado).
- `inicioMinutos` (Int): Início do turno em minutos desde as 00:00 (ex: 480 para 08:00).
- `fimMinutos` (Int): Término do turno em minutos desde as 00:00 (ex: 1080 para 18:00).

#### Tabela `BloqueioAgenda`
Períodos pontuais bloqueados manualmente na agenda.
- `inicio` e `fim` (Timestamptz): Intervalo temporal bloqueado.
- `motivo` (String, Opcional): Descrição da ausência ou indisponibilidade.

---

### 3.2. Domínio: Serviços e Ofertas

#### Tabela `Servico`
Catálogo de serviços oferecidos pelo profissional.
- `nome` (String): Nome do serviço (ex: "Corte Degradê", "Design de Sobrancelhas").
- `duracaoMinutos` (Int): Duração prevista do procedimento.
- `intervaloAposMinutos` (Int, Default `0`): Tempo reservado após o serviço para limpeza e descanso.
- `precoCentavos` (Int): Preço do serviço em centavos.
- `regraCobranca` (Enum `RegraCobranca`): `PRESENCIAL`, `SINAL` ou `INTEGRAL_ANTECIPADO`.
- `valorSinalCentavos` (Int, Opcional): Montante exigido antecipadamente quando a regra for `SINAL`.
- `tipoLocal` (Enum `TipoLocal`): `ENDERECO_FIXO`, `DOMICILIO_CLIENTE` ou `LOCAL_COMBINADO`.
- `ativo` (Boolean, Default `true`): Visibilidade do serviço no catálogo público.

---

### 3.3. Domínio: Reservas e Atendimentos

#### Tabela `Reserva`
Registro central de cada agendamento efetuado.
- `tokenPublico` (String, UK, UUID): Identificador seguro utilizado pelo cliente para acessar `/reserva/[token]`.
- `chaveIdempotenciaOrigem` (String, UK, Opcional): Token para garantia de unicidade em submissões concorrentes.
- `clienteNome`, `clienteEmail`, `clienteTelefoneWhatsapp` (String): Dados de contato do consumidor.
- `estado` (Enum `EstadoReserva`): Status no ciclo de vida da reserva.
- `inicio` e `fim` (Timestamptz): Período total reservado na agenda.
- `precoTotalCentavos` (Int): Valor total somado dos serviços.
- `valorAntecipadoCentavos` (Int): Montante exigido antes do atendimento.
- `pagamentoInformadoEm` e `pagamentoConfirmadoEm` (Timestamptz, Opcionais): Timestamps do fluxo financeiro.
- `pagamentoPresencialConfirmado` (Boolean, Default `false`): Quitação presencial confirmada no painel.
- `expiraEm` (Timestamptz, Opcional): Prazo final para pagamento do sinal antes do cancelamento automático.

#### Tabela `ItemServicoReserva`
Snapshots dos serviços incluídos em uma reserva no instante da criação (imutabilidade de preços e durações históricas).
- `ordem` (Int): Ordem de execução do serviço na sessão (combinação `[reservaId, ordem]` única).

#### Tabela `HistoricoReserva`
Trilha de auditoria imutável de todas as transições de estado da reserva.
- `estadoAnterior` (Enum `EstadoReserva`, Opcional) e `estadoNovo` (Enum `EstadoReserva`).
- `ator` (Enum `AtorTransicaoReserva`): `CLIENTE`, `PROFISSIONAL`, `SISTEMA` ou `WHATSAPP`.
- `motivo` (String, Opcional): Justificativa da transição (ex: motivo da recusa ou cancelamento).
- `correlacaoId` (String, Opcional): ID de rastreabilidade distribuída.

#### Tabela `SolicitacaoAlteracaoReserva`
Pedidos formais de remarcação de horário ou cancelamento abertos pelo cliente.
- `tipo` (Enum `TipoAlteracaoReserva`): `CANCELAMENTO` ou `REMARCACAO`.
- `novoInicio` (Timestamptz, Opcional): Data e hora solicitada para remarcação.
- `estado` (Enum `EstadoSolicitacaoAlteracao`): `PENDENTE`, `APROVADA`, `RECUSADA`.

---

### 3.4. Domínio: Mensageria e WhatsApp

#### Tabela `NotificacaoReserva`
Fila transacional (Outbox) de mensagens relacionadas às reservas.
- `tipo` (Enum `TipoNotificacao`): `NOVA_RESERVA_PROFISSIONAL`, `DECISAO_RESERVA_CLIENTE`, `LEMBRETE_24_HORAS`, `LEMBRETE_2_HORAS`.
- `agendadaPara` (Timestamptz): Momento exato em que a notificação deve ser disparada.

#### Tabela `EntregaNotificacao`
Tentativas de entrega física por canal para cada notificação da fila.
- `canal` (Enum `CanalNotificacao`): `WHATSAPP` ou `EMAIL`.
- `estado` (Enum `EstadoEntregaNotificacao`): `PENDENTE`, `PROCESSANDO`, `ENVIADA`, `FALHOU`, `CANCELADA`.
- `tentativas` (Int): Contador incremental de tentativas de despacho.
- `proximaTentativaEm` e `bloqueadoAte` (Timestamptz): Controle de lock distribuído e backoff exponencial.

#### Tabelas `IntegracaoWhatsApp`, `SessaoWhatsApp`, `EventoWhatsAppRecebido` e `EntregaMensagemWhatsApp`
Orquestração da conexão Evolution API, recebimento de webhooks assinados, controle de estado conversacional do bot interativo e envio confiável de respostas.

---

### 3.5. Domínio: Assinaturas SaaS (Monetização)

#### Tabela `Assinatura`
Controle do ciclo de vida da assinatura do profissional no AgendaJá.
- `estado` (Enum `EstadoAssinatura`): `TESTE_ATIVO`, `ATIVA`, `PAGAMENTO_ATRASADO`, `CANCELAMENTO_AGENDADO`, `INATIVA`.
- `inicioTeste` e `fimTeste` (Timestamptz): Prazo de 7 dias de avaliação gratuita concedido no cadastro.
- `fimPeriodoAtual` (Timestamptz, Opcional): Data de expiração do ciclo pago atual no Mercado Pago.
- `mercadoPagoPreapprovalId` (String, UK, Opcional): Identificador da assinatura recorrente na API do Mercado Pago.

#### Tabela `EventoMercadoPagoRecebido`
Tabela de ingestão idempotente dos webhooks enviados pelo Mercado Pago (`/api/webhooks/mercadopago`).
- Controla recebimento, lock temporário (`bloqueadoAte`), contagem de tentativas e idempotência através de chave única.

---

### 3.6. Domínio: Reputação e Moderação

#### Tabela `Avaliacao`
- `reservaId` (String, UK, Opcional): Garante a regra de **1 avaliação por reserva**.
- `nota` (Int, 1 a 5): Pontuação em estrelas.
- `comentario` (String): Texto do depoimento do cliente.

#### Tabela `DenunciaAvaliacao`
- `protocolo` (String, UK, UUID): Protocolo público gerado para o denunciante acompanhar o processo.
- `origemHash` (String): Hash SHA-256 do IP e cabeçalhos para proteção contra flood de denúncias.

---

### 3.7. Domínio: Segurança e Rate Limiting

#### Tabela `ContadorLimitePublico`
Implementa rate limiting persistente em banco com granularidade por tipo de ação pública e hash do cliente.
- `chave única:` `[acao, origemHash, janelaInicio]`.
- Utilizada para barrar ataques de força bruta, scraping no catálogo e disparo massivo de reservas falsas.

---

## 4. Enums do Sistema

| Enum | Valores |
| :--- | :--- |
| `RegraCobranca` | `PRESENCIAL`, `SINAL`, `INTEGRAL_ANTECIPADO` |
| `TipoLocal` | `ENDERECO_FIXO`, `DOMICILIO_CLIENTE`, `LOCAL_COMBINADO` |
| `EstadoReserva` | `AGUARDANDO_PAGAMENTO`, `AGUARDANDO_CONFIRMACAO`, `CONFIRMADA`, `ALTERACAO_SOLICITADA`, `RECUSADA`, `CANCELADA`, `EXPIRADA`, `CONCLUIDA`, `NAO_COMPARECEU` |
| `AtorTransicaoReserva` | `CLIENTE`, `PROFISSIONAL`, `SISTEMA`, `WHATSAPP` |
| `TipoAlteracaoReserva` | `CANCELAMENTO`, `REMARCACAO` |
| `EstadoSolicitacaoAlteracao` | `PENDENTE`, `APROVADA`, `RECUSADA` |
| `EstadoAssinatura` | `TESTE_ATIVO`, `ATIVA`, `PAGAMENTO_ATRASADO`, `CANCELAMENTO_AGENDADO`, `INATIVA` |
| `TipoNotificacao` | `NOVA_RESERVA_PROFISSIONAL`, `DECISAO_RESERVA_CLIENTE`, `LEMBRETE_24_HORAS`, `LEMBRETE_2_HORAS` |
| `EstadoNotificacao` | `AGENDADA`, `ENVIADA`, `FALHOU`, `CANCELADA` |
| `CanalNotificacao` | `EMAIL`, `WHATSAPP` |
| `EstadoEntregaNotificacao` | `PENDENTE`, `PROCESSANDO`, `ENVIADA`, `FALHOU`, `CANCELADA` |
| `EstadoConexaoWhatsApp` | `DESCONECTADA`, `AGUARDANDO_QR`, `CONECTADA`, `ERRO` |
| `EstadoEventoWhatsApp` | `RECEBIDO`, `PROCESSANDO`, `PROCESSADO`, `FALHOU` |
| `EstadoEventoMercadoPago` | `RECEBIDO`, `PROCESSANDO`, `PROCESSADO`, `IGNORADO`, `FALHOU` |
| `AcaoPublica` | `BUSCAR_DIRETORIO`, `OBTER_PERFIL_PUBLICO`, `LISTAR_SERVICOS_PUBLICOS`, `CONSULTAR_DISPONIBILIDADE`, `CRIAR_RESERVA`, `CONSULTAR_RESERVA`, `INFORMAR_PAGAMENTO`, `SOLICITAR_ALTERACAO`, `LISTAR_AVALIACOES`, `ENVIAR_AVALIACAO`, `DENUNCIAR_AVALIACAO`, `OBTER_ATALHO_WHATSAPP` |

---

## 5. Regras Especiais de Banco e Triggers SQL Customizadas

Além das restrições comuns mantidas pelo schema Prisma, o banco possui duas implementações essenciais de integridade via migrações SQL nativas do PostgreSQL.

### 5.1. Restrição de Exclusão Temporal Contra Sobreposição de Horários

Para eliminar matematicamente qualquer possibilidade de reservas sobrepostas (*race condition*) no mesmo perfil profissional, a migração `20260821200000_proteger_concorrencia_reservas` introduziu uma restrição de exclusão (`EXCLUDE USING GIST`) utilizando a extensão PostgreSQL `btree_gist`:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Reserva"
ADD CONSTRAINT "Reserva_sem_sobreposicao_ativa"
EXCLUDE USING GIST (
  "perfilProfissionalId" WITH =,
  tstzrange("inicio", "fim", '[)') WITH &&
)
WHERE (
  "estado" IN (
    'AGUARDANDO_PAGAMENTO',
    'AGUARDANDO_CONFIRMACAO',
    'CONFIRMADA',
    'ALTERACAO_SOLICITADA'
  )
);
```

**Como funciona:**
- O operador `=` assegura o isolamento por profissional.
- O operador `&&` analisa se o intervalo semi-aberto `[inicio, fim)` sobrepõe qualquer outro intervalo já existente.
- A cláusula `WHERE` filtra apenas os estados ativos da reserva. Se uma reserva for cancelada, recusada ou expirada, o intervalo é liberado de forma imediata e atômica.

### 5.2. Trigger de Imutabilidade do Histórico de Reserva

Para conformidade de auditoria e segurança jurídica, nenhum registro na tabela `HistoricoReserva` pode ser alterado ou deletado. A migração `20260927120000_permitir_exclusao_historico_na_remocao_conta` consolidou essa garantia:

```sql
CREATE OR REPLACE FUNCTION "impedir_mutacao_historico_reserva"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('app.permitir_exclusao_historico', true) = 'true' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'O histórico de reserva é imutável.';
END;
$$;

CREATE TRIGGER "HistoricoReserva_imutavel"
BEFORE UPDATE OR DELETE ON "HistoricoReserva"
FOR EACH ROW EXECUTE FUNCTION "impedir_mutacao_historico_reserva"();
```

**Como funciona:**
- Qualquer comando `UPDATE` ou `DELETE` comum dispara a exceção e cancela a transação.
- A única exceção admitida ocorre durante o processo de **exclusão integral da conta do profissional**, onde o código da aplicação executa explicitamente `SET LOCAL app.permitir_exclusao_historico = 'true'` dentro de uma transação isolada antes de deletar em cascata os registros do profissional.
