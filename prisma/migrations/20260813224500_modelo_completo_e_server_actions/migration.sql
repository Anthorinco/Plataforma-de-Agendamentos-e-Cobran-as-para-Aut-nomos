-- CreateEnum
CREATE TYPE "EstadoReserva" AS ENUM ('AGUARDANDO_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA', 'ALTERACAO_SOLICITADA', 'RECUSADA', 'CANCELADA', 'EXPIRADA', 'CONCLUIDA', 'NAO_COMPARECEU');
CREATE TYPE "TipoAlteracaoReserva" AS ENUM ('CANCELAMENTO', 'REMARCACAO');
CREATE TYPE "EstadoSolicitacaoAlteracao" AS ENUM ('PENDENTE', 'APROVADA', 'RECUSADA');
CREATE TYPE "EstadoAssinatura" AS ENUM ('TESTE_ATIVO', 'ATIVA', 'PAGAMENTO_ATRASADO', 'CANCELAMENTO_AGENDADO', 'INATIVA');
CREATE TYPE "TipoNotificacao" AS ENUM ('LEMBRETE_24_HORAS');
CREATE TYPE "EstadoNotificacao" AS ENUM ('AGENDADA', 'ENVIADA', 'FALHOU', 'CANCELADA');
CREATE TYPE "AcaoPublica" AS ENUM ('BUSCAR_DIRETORIO', 'OBTER_PERFIL_PUBLICO', 'LISTAR_SERVICOS_PUBLICOS', 'CONSULTAR_DISPONIBILIDADE', 'CRIAR_RESERVA', 'CONSULTAR_RESERVA', 'INFORMAR_PAGAMENTO', 'SOLICITAR_ALTERACAO', 'LISTAR_AVALIACOES', 'ENVIAR_AVALIACAO', 'DENUNCIAR_AVALIACAO', 'OBTER_ATALHO_WHATSAPP');

-- AlterTable
ALTER TABLE "PerfilProfissional"
ADD COLUMN "fotoUrl" TEXT,
ADD COLUMN "instrucoesCobrancaExterna" TEXT,
ADD CONSTRAINT "PerfilProfissional_antecedencia_check" CHECK ("antecedenciaMinimaMinutos" >= 0),
ADD CONSTRAINT "PerfilProfissional_janela_check" CHECK ("janelaAgendamentoDias" > 0);

ALTER TABLE "Servico"
ADD CONSTRAINT "Servico_duracao_check" CHECK ("duracaoMinutos" > 0),
ADD CONSTRAINT "Servico_intervalo_check" CHECK ("intervaloAposMinutos" >= 0),
ADD CONSTRAINT "Servico_preco_check" CHECK ("precoCentavos" >= 0),
ADD CONSTRAINT "Servico_sinal_check" CHECK (
  ("regraCobranca" = 'SINAL' AND "valorSinalCentavos" > 0 AND "valorSinalCentavos" <= "precoCentavos")
  OR ("regraCobranca" <> 'SINAL' AND "valorSinalCentavos" IS NULL)
);

ALTER TABLE "JanelaAtendimento"
ADD CONSTRAINT "JanelaAtendimento_dia_check" CHECK ("diaDaSemana" BETWEEN 0 AND 6),
ADD CONSTRAINT "JanelaAtendimento_intervalo_check" CHECK ("inicioMinutos" >= 0 AND "fimMinutos" <= 1440 AND "inicioMinutos" < "fimMinutos");

ALTER TABLE "BloqueioAgenda"
ADD CONSTRAINT "BloqueioAgenda_intervalo_check" CHECK ("inicio" < "fim");

-- CreateTable
CREATE TABLE "Reserva" (
    "id" TEXT NOT NULL,
    "tokenPublico" TEXT NOT NULL,
    "perfilProfissionalId" TEXT NOT NULL,
    "clienteClerkUsuarioId" TEXT,
    "clienteNome" TEXT NOT NULL,
    "clienteEmail" TEXT NOT NULL,
    "clienteTelefoneWhatsapp" TEXT NOT NULL,
    "estado" "EstadoReserva" NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fim" TIMESTAMPTZ(3) NOT NULL,
    "observacoes" TEXT,
    "precoTotalCentavos" INTEGER NOT NULL,
    "valorAntecipadoCentavos" INTEGER NOT NULL,
    "instrucoesCobrancaExterna" TEXT,
    "pagamentoInformadoEm" TIMESTAMPTZ(3),
    "pagamentoConfirmadoEm" TIMESTAMPTZ(3),
    "pagamentoPresencialConfirmado" BOOLEAN NOT NULL DEFAULT false,
    "expiraEm" TIMESTAMPTZ(3),
    "motivoRecusa" TEXT,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Reserva_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Reserva_intervalo_check" CHECK ("inicio" < "fim"),
    CONSTRAINT "Reserva_valores_check" CHECK ("precoTotalCentavos" >= 0 AND "valorAntecipadoCentavos" >= 0 AND "valorAntecipadoCentavos" <= "precoTotalCentavos")
);

CREATE TABLE "ItemServicoReserva" (
    "id" TEXT NOT NULL,
    "reservaId" TEXT NOT NULL,
    "servicoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "duracaoMinutos" INTEGER NOT NULL,
    "intervaloAposMinutos" INTEGER NOT NULL,
    "precoCentavos" INTEGER NOT NULL,
    "regraCobranca" "RegraCobranca" NOT NULL,
    "valorSinalCentavos" INTEGER,
    "tipoLocal" "TipoLocal" NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "ItemServicoReserva_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ItemServicoReserva_valores_check" CHECK ("duracaoMinutos" > 0 AND "intervaloAposMinutos" >= 0 AND "precoCentavos" >= 0 AND "ordem" >= 0)
);

CREATE TABLE "SolicitacaoAlteracaoReserva" (
    "id" TEXT NOT NULL,
    "reservaId" TEXT NOT NULL,
    "tipo" "TipoAlteracaoReserva" NOT NULL,
    "motivo" TEXT NOT NULL,
    "novoInicio" TIMESTAMPTZ(3),
    "estadoAnterior" "EstadoReserva" NOT NULL,
    "estado" "EstadoSolicitacaoAlteracao" NOT NULL DEFAULT 'PENDENTE',
    "motivoDecisao" TEXT,
    "solicitadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decididaEm" TIMESTAMPTZ(3),

    CONSTRAINT "SolicitacaoAlteracaoReserva_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SolicitacaoAlteracaoReserva_novo_inicio_check" CHECK (("tipo" = 'REMARCACAO' AND "novoInicio" IS NOT NULL) OR ("tipo" = 'CANCELAMENTO' AND "novoInicio" IS NULL))
);

CREATE TABLE "Assinatura" (
    "id" TEXT NOT NULL,
    "perfilProfissionalId" TEXT NOT NULL,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "estado" "EstadoAssinatura" NOT NULL DEFAULT 'TESTE_ATIVO',
    "inicioTeste" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fimTeste" TIMESTAMPTZ(3) NOT NULL,
    "fimPeriodoAtual" TIMESTAMPTZ(3),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Assinatura_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Assinatura_teste_check" CHECK ("inicioTeste" < "fimTeste")
);

CREATE TABLE "Avaliacao" (
    "id" TEXT NOT NULL,
    "perfilProfissionalId" TEXT NOT NULL,
    "nomeAutor" TEXT NOT NULL,
    "nota" INTEGER NOT NULL,
    "comentario" TEXT NOT NULL,
    "publicadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Avaliacao_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Avaliacao_nota_check" CHECK ("nota" BETWEEN 1 AND 5)
);

CREATE TABLE "DenunciaAvaliacao" (
    "id" TEXT NOT NULL,
    "protocolo" TEXT NOT NULL,
    "avaliacaoId" TEXT NOT NULL,
    "emailContato" TEXT NOT NULL,
    "motivo" TEXT NOT NULL,
    "recebidaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DenunciaAvaliacao_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "NotificacaoReserva" (
    "id" TEXT NOT NULL,
    "reservaId" TEXT NOT NULL,
    "tipo" "TipoNotificacao" NOT NULL,
    "estado" "EstadoNotificacao" NOT NULL DEFAULT 'AGENDADA',
    "agendadaPara" TIMESTAMPTZ(3) NOT NULL,
    "identificadorExterno" TEXT,
    "enviadaEm" TIMESTAMPTZ(3),
    "erro" TEXT,
    "criadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificacaoReserva_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EnvioPublico" (
    "id" TEXT NOT NULL,
    "acao" "AcaoPublica" NOT NULL,
    "origemHash" TEXT NOT NULL,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnvioPublico_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Reserva_tokenPublico_key" ON "Reserva"("tokenPublico");
CREATE INDEX "Reserva_perfilProfissionalId_inicio_fim_idx" ON "Reserva"("perfilProfissionalId", "inicio", "fim");
CREATE INDEX "Reserva_perfilProfissionalId_estado_idx" ON "Reserva"("perfilProfissionalId", "estado");
CREATE INDEX "Reserva_expiraEm_estado_idx" ON "Reserva"("expiraEm", "estado");
CREATE INDEX "ItemServicoReserva_servicoId_idx" ON "ItemServicoReserva"("servicoId");
CREATE UNIQUE INDEX "ItemServicoReserva_reservaId_ordem_key" ON "ItemServicoReserva"("reservaId", "ordem");
CREATE INDEX "SolicitacaoAlteracaoReserva_reservaId_estado_idx" ON "SolicitacaoAlteracaoReserva"("reservaId", "estado");
CREATE UNIQUE INDEX "SolicitacaoAlteracaoReserva_uma_pendente_key" ON "SolicitacaoAlteracaoReserva"("reservaId") WHERE "estado" = 'PENDENTE';
CREATE UNIQUE INDEX "Assinatura_perfilProfissionalId_key" ON "Assinatura"("perfilProfissionalId");
CREATE UNIQUE INDEX "Assinatura_stripeCustomerId_key" ON "Assinatura"("stripeCustomerId");
CREATE UNIQUE INDEX "Assinatura_stripeSubscriptionId_key" ON "Assinatura"("stripeSubscriptionId");
CREATE INDEX "Avaliacao_perfilProfissionalId_publicadaEm_idx" ON "Avaliacao"("perfilProfissionalId", "publicadaEm");
CREATE UNIQUE INDEX "DenunciaAvaliacao_protocolo_key" ON "DenunciaAvaliacao"("protocolo");
CREATE INDEX "DenunciaAvaliacao_avaliacaoId_recebidaEm_idx" ON "DenunciaAvaliacao"("avaliacaoId", "recebidaEm");
CREATE INDEX "NotificacaoReserva_estado_agendadaPara_idx" ON "NotificacaoReserva"("estado", "agendadaPara");
CREATE UNIQUE INDEX "NotificacaoReserva_reservaId_tipo_key" ON "NotificacaoReserva"("reservaId", "tipo");
CREATE INDEX "EnvioPublico_acao_origemHash_criadoEm_idx" ON "EnvioPublico"("acao", "origemHash", "criadoEm");

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_perfilProfissionalId_fkey" FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ItemServicoReserva" ADD CONSTRAINT "ItemServicoReserva_reservaId_fkey" FOREIGN KEY ("reservaId") REFERENCES "Reserva"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ItemServicoReserva" ADD CONSTRAINT "ItemServicoReserva_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "Servico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SolicitacaoAlteracaoReserva" ADD CONSTRAINT "SolicitacaoAlteracaoReserva_reservaId_fkey" FOREIGN KEY ("reservaId") REFERENCES "Reserva"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Assinatura" ADD CONSTRAINT "Assinatura_perfilProfissionalId_fkey" FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Avaliacao" ADD CONSTRAINT "Avaliacao_perfilProfissionalId_fkey" FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DenunciaAvaliacao" ADD CONSTRAINT "DenunciaAvaliacao_avaliacaoId_fkey" FOREIGN KEY ("avaliacaoId") REFERENCES "Avaliacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificacaoReserva" ADD CONSTRAINT "NotificacaoReserva_reservaId_fkey" FOREIGN KEY ("reservaId") REFERENCES "Reserva"("id") ON DELETE CASCADE ON UPDATE CASCADE;
