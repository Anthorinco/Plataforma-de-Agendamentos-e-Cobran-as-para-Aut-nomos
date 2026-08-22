-- Estados operacionais do backend.
CREATE TYPE "AtorTransicaoReserva" AS ENUM ('CLIENTE', 'PROFISSIONAL', 'SISTEMA', 'WHATSAPP');
CREATE TYPE "CanalNotificacao" AS ENUM ('EMAIL', 'WHATSAPP');
CREATE TYPE "EstadoEntregaNotificacao" AS ENUM ('PENDENTE', 'PROCESSANDO', 'ENVIADA', 'FALHOU', 'CANCELADA');
CREATE TYPE "EstadoConexaoWhatsApp" AS ENUM ('DESCONECTADA', 'AGUARDANDO_QR', 'CONECTADA', 'ERRO');
CREATE TYPE "EstadoEventoWhatsApp" AS ENUM ('RECEBIDO', 'PROCESSANDO', 'PROCESSADO', 'FALHOU');
CREATE TYPE "EstadoEventoStripe" AS ENUM ('RECEBIDO', 'PROCESSANDO', 'PROCESSADO', 'IGNORADO', 'FALHOU');

ALTER TABLE "Assinatura"
ADD COLUMN "ultimoEventoStripeId" TEXT,
ADD COLUMN "ultimoEventoStripeCriadoEm" TIMESTAMPTZ(3);

ALTER TABLE "Reserva"
ADD COLUMN "chaveIdempotenciaOrigem" TEXT;

CREATE UNIQUE INDEX "Reserva_chaveIdempotenciaOrigem_key"
ON "Reserva"("chaveIdempotenciaOrigem");

ALTER TABLE "DenunciaAvaliacao"
ADD COLUMN "chaveIdempotencia" TEXT,
ADD COLUMN "origemHash" TEXT,
ADD COLUMN "notificacaoSuporteEstado" "EstadoEntregaNotificacao" NOT NULL DEFAULT 'PENDENTE',
ADD COLUMN "notificacaoTentativas" INTEGER NOT NULL DEFAULT 0;

UPDATE "DenunciaAvaliacao"
SET
  "chaveIdempotencia" = 'legado:' || "id",
  "origemHash" = 'legado:' || "id";

ALTER TABLE "DenunciaAvaliacao"
ALTER COLUMN "chaveIdempotencia" SET NOT NULL,
ALTER COLUMN "origemHash" SET NOT NULL,
ADD CONSTRAINT "DenunciaAvaliacao_tentativas_check" CHECK ("notificacaoTentativas" >= 0);

CREATE UNIQUE INDEX "DenunciaAvaliacao_chaveIdempotencia_key"
ON "DenunciaAvaliacao"("chaveIdempotencia");
CREATE INDEX "DenunciaAvaliacao_notificacaoSuporteEstado_recebidaEm_idx"
ON "DenunciaAvaliacao"("notificacaoSuporteEstado", "recebidaEm");

CREATE TABLE "HistoricoReserva" (
  "id" TEXT NOT NULL,
  "reservaId" TEXT NOT NULL,
  "estadoAnterior" "EstadoReserva",
  "estadoNovo" "EstadoReserva" NOT NULL,
  "ator" "AtorTransicaoReserva" NOT NULL,
  "motivo" TEXT,
  "correlacaoId" TEXT,
  "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HistoricoReserva_pkey" PRIMARY KEY ("id")
);

INSERT INTO "HistoricoReserva" (
  "id",
  "reservaId",
  "estadoAnterior",
  "estadoNovo",
  "ator",
  "motivo",
  "correlacaoId"
)
SELECT
  'legado:' || "id",
  "id",
  NULL,
  "estado",
  'SISTEMA'::"AtorTransicaoReserva",
  'Estado existente antes da trilha de auditoria.',
  'migracao:controle-operacional'
FROM "Reserva";

CREATE TABLE "EventoStripeRecebido" (
  "id" TEXT NOT NULL,
  "tipo" TEXT NOT NULL,
  "objetoId" TEXT,
  "criadoStripeEm" TIMESTAMPTZ(3) NOT NULL,
  "estado" "EstadoEventoStripe" NOT NULL DEFAULT 'RECEBIDO',
  "tentativas" INTEGER NOT NULL DEFAULT 0,
  "bloqueadoAte" TIMESTAMPTZ(3),
  "erroCodigo" TEXT,
  "recebidoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processadoEm" TIMESTAMPTZ(3),
  CONSTRAINT "EventoStripeRecebido_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EventoStripeRecebido_tentativas_check" CHECK ("tentativas" >= 0)
);

CREATE TABLE "EntregaNotificacao" (
  "id" TEXT NOT NULL,
  "notificacaoReservaId" TEXT NOT NULL,
  "canal" "CanalNotificacao" NOT NULL,
  "estado" "EstadoEntregaNotificacao" NOT NULL DEFAULT 'PENDENTE',
  "tentativas" INTEGER NOT NULL DEFAULT 0,
  "proximaTentativaEm" TIMESTAMPTZ(3) NOT NULL,
  "bloqueadoAte" TIMESTAMPTZ(3),
  "identificadorExterno" TEXT,
  "enviadaEm" TIMESTAMPTZ(3),
  "erroCodigo" TEXT,
  "criadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "atualizadaEm" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "EntregaNotificacao_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EntregaNotificacao_tentativas_check" CHECK ("tentativas" >= 0)
);

ALTER TABLE "NotificacaoReserva"
ADD COLUMN "chaveIdempotencia" TEXT;

UPDATE "NotificacaoReserva"
SET "chaveIdempotencia" = 'legado:' || "id";

ALTER TABLE "NotificacaoReserva"
ALTER COLUMN "chaveIdempotencia" SET NOT NULL;

DROP INDEX "NotificacaoReserva_reservaId_tipo_key";
CREATE UNIQUE INDEX "NotificacaoReserva_chaveIdempotencia_key"
ON "NotificacaoReserva"("chaveIdempotencia");
CREATE INDEX "NotificacaoReserva_reservaId_tipo_estado_idx"
ON "NotificacaoReserva"("reservaId", "tipo", "estado");

-- Preserva o estado das notificações antigas antes de remover os campos agregados.
INSERT INTO "EntregaNotificacao" (
  "id",
  "notificacaoReservaId",
  "canal",
  "estado",
  "tentativas",
  "proximaTentativaEm",
  "identificadorExterno",
  "enviadaEm",
  "erroCodigo",
  "atualizadaEm"
)
SELECT
  "id" || ':EMAIL',
  "id",
  'EMAIL'::"CanalNotificacao",
  CASE "estado"
    WHEN 'ENVIADA' THEN 'ENVIADA'::"EstadoEntregaNotificacao"
    WHEN 'FALHOU' THEN 'FALHOU'::"EstadoEntregaNotificacao"
    WHEN 'CANCELADA' THEN 'CANCELADA'::"EstadoEntregaNotificacao"
    ELSE 'PENDENTE'::"EstadoEntregaNotificacao"
  END,
  CASE WHEN "estado" = 'FALHOU' THEN 1 ELSE 0 END,
  "agendadaPara",
  "identificadorExterno",
  "enviadaEm",
  CASE WHEN "erro" IS NULL THEN NULL ELSE 'LEGADO' END,
  CURRENT_TIMESTAMP
FROM "NotificacaoReserva";

INSERT INTO "EntregaNotificacao" (
  "id",
  "notificacaoReservaId",
  "canal",
  "estado",
  "tentativas",
  "proximaTentativaEm",
  "identificadorExterno",
  "enviadaEm",
  "erroCodigo",
  "atualizadaEm"
)
SELECT
  "id" || ':WHATSAPP',
  "id",
  'WHATSAPP'::"CanalNotificacao",
  CASE "estado"
    WHEN 'ENVIADA' THEN 'ENVIADA'::"EstadoEntregaNotificacao"
    WHEN 'FALHOU' THEN 'FALHOU'::"EstadoEntregaNotificacao"
    WHEN 'CANCELADA' THEN 'CANCELADA'::"EstadoEntregaNotificacao"
    ELSE 'PENDENTE'::"EstadoEntregaNotificacao"
  END,
  CASE WHEN "estado" = 'FALHOU' THEN 1 ELSE 0 END,
  "agendadaPara",
  "identificadorExterno",
  "enviadaEm",
  CASE WHEN "erro" IS NULL THEN NULL ELSE 'LEGADO' END,
  CURRENT_TIMESTAMP
FROM "NotificacaoReserva";

ALTER TABLE "NotificacaoReserva"
DROP COLUMN "identificadorExterno",
DROP COLUMN "enviadaEm",
DROP COLUMN "erro";

CREATE TABLE "ContadorLimitePublico" (
  "id" TEXT NOT NULL,
  "acao" "AcaoPublica" NOT NULL,
  "origemHash" TEXT NOT NULL,
  "janelaInicio" TIMESTAMPTZ(3) NOT NULL,
  "quantidade" INTEGER NOT NULL DEFAULT 0,
  "expiraEm" TIMESTAMPTZ(3) NOT NULL,
  "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ContadorLimitePublico_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ContadorLimitePublico_quantidade_check" CHECK ("quantidade" >= 0)
);

DROP TABLE "EnvioPublico";

CREATE TABLE "IntegracaoWhatsApp" (
  "id" TEXT NOT NULL,
  "perfilProfissionalId" TEXT NOT NULL,
  "nomeInstancia" TEXT NOT NULL,
  "numeroConectado" TEXT,
  "codigoAtivacaoPublico" TEXT NOT NULL,
  "segredoWebhookHash" CHAR(64) NOT NULL,
  "estado" "EstadoConexaoWhatsApp" NOT NULL DEFAULT 'DESCONECTADA',
  "botAtivo" BOOLEAN NOT NULL DEFAULT false,
  "ultimaVerificacaoEm" TIMESTAMPTZ(3),
  "ultimoFuncionamentoEm" TIMESTAMPTZ(3),
  "erroCodigo" TEXT,
  "riscoNumeroPessoalAceitoEm" TIMESTAMPTZ(3),
  "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "IntegracaoWhatsApp_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SessaoWhatsApp" (
  "id" TEXT NOT NULL,
  "integracaoWhatsAppId" TEXT NOT NULL,
  "numeroTelefone" TEXT NOT NULL,
  "etapa" TEXT NOT NULL DEFAULT 'MENU_PRINCIPAL',
  "dadosTemporarios" JSONB,
  "ativadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiraEm" TIMESTAMPTZ(3) NOT NULL,
  "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "SessaoWhatsApp_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EventoWhatsAppRecebido" (
  "id" TEXT NOT NULL,
  "integracaoWhatsAppId" TEXT NOT NULL,
  "mensagemId" TEXT NOT NULL,
  "estado" "EstadoEventoWhatsApp" NOT NULL DEFAULT 'RECEBIDO',
  "tentativas" INTEGER NOT NULL DEFAULT 0,
  "bloqueadoAte" TIMESTAMPTZ(3),
  "erroCodigo" TEXT,
  "recebidoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processadoEm" TIMESTAMPTZ(3),
  CONSTRAINT "EventoWhatsAppRecebido_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EventoWhatsAppRecebido_tentativas_check" CHECK ("tentativas" >= 0)
);

CREATE INDEX "HistoricoReserva_reservaId_criadoEm_idx"
ON "HistoricoReserva"("reservaId", "criadoEm");
CREATE INDEX "EventoStripeRecebido_estado_recebidoEm_idx"
ON "EventoStripeRecebido"("estado", "recebidoEm");
CREATE INDEX "EventoStripeRecebido_objetoId_criadoStripeEm_idx"
ON "EventoStripeRecebido"("objetoId", "criadoStripeEm");
CREATE UNIQUE INDEX "EntregaNotificacao_notificacaoReservaId_canal_key"
ON "EntregaNotificacao"("notificacaoReservaId", "canal");
CREATE INDEX "EntregaNotificacao_estado_proximaTentativaEm_bloqueadoAte_idx"
ON "EntregaNotificacao"("estado", "proximaTentativaEm", "bloqueadoAte");
CREATE UNIQUE INDEX "ContadorLimitePublico_acao_origemHash_janelaInicio_key"
ON "ContadorLimitePublico"("acao", "origemHash", "janelaInicio");
CREATE INDEX "ContadorLimitePublico_expiraEm_idx"
ON "ContadorLimitePublico"("expiraEm");
CREATE UNIQUE INDEX "IntegracaoWhatsApp_perfilProfissionalId_key"
ON "IntegracaoWhatsApp"("perfilProfissionalId");
CREATE UNIQUE INDEX "IntegracaoWhatsApp_nomeInstancia_key"
ON "IntegracaoWhatsApp"("nomeInstancia");
CREATE UNIQUE INDEX "IntegracaoWhatsApp_codigoAtivacaoPublico_key"
ON "IntegracaoWhatsApp"("codigoAtivacaoPublico");
CREATE INDEX "IntegracaoWhatsApp_estado_botAtivo_idx"
ON "IntegracaoWhatsApp"("estado", "botAtivo");
CREATE UNIQUE INDEX "SessaoWhatsApp_integracaoWhatsAppId_numeroTelefone_key"
ON "SessaoWhatsApp"("integracaoWhatsAppId", "numeroTelefone");
CREATE INDEX "SessaoWhatsApp_expiraEm_idx"
ON "SessaoWhatsApp"("expiraEm");
CREATE UNIQUE INDEX "EventoWhatsAppRecebido_integracaoWhatsAppId_mensagemId_key"
ON "EventoWhatsAppRecebido"("integracaoWhatsAppId", "mensagemId");
CREATE INDEX "EventoWhatsAppRecebido_estado_bloqueadoAte_recebidoEm_idx"
ON "EventoWhatsAppRecebido"("estado", "bloqueadoAte", "recebidoEm");
CREATE INDEX "EventoWhatsAppRecebido_recebidoEm_idx"
ON "EventoWhatsAppRecebido"("recebidoEm");

ALTER TABLE "HistoricoReserva"
ADD CONSTRAINT "HistoricoReserva_reservaId_fkey"
FOREIGN KEY ("reservaId") REFERENCES "Reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EntregaNotificacao"
ADD CONSTRAINT "EntregaNotificacao_notificacaoReservaId_fkey"
FOREIGN KEY ("notificacaoReservaId") REFERENCES "NotificacaoReserva"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IntegracaoWhatsApp"
ADD CONSTRAINT "IntegracaoWhatsApp_perfilProfissionalId_fkey"
FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SessaoWhatsApp"
ADD CONSTRAINT "SessaoWhatsApp_integracaoWhatsAppId_fkey"
FOREIGN KEY ("integracaoWhatsAppId") REFERENCES "IntegracaoWhatsApp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventoWhatsAppRecebido"
ADD CONSTRAINT "EventoWhatsAppRecebido_integracaoWhatsAppId_fkey"
FOREIGN KEY ("integracaoWhatsAppId") REFERENCES "IntegracaoWhatsApp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
