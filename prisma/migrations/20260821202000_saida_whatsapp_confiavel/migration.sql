CREATE TABLE "EntregaMensagemWhatsApp" (
  "id" TEXT NOT NULL,
  "chaveIdempotencia" TEXT NOT NULL,
  "integracaoWhatsAppId" TEXT NOT NULL,
  "eventoWhatsAppRecebidoId" TEXT NOT NULL,
  "numeroTelefone" TEXT NOT NULL,
  "texto" TEXT NOT NULL,
  "estado" "EstadoEntregaNotificacao" NOT NULL DEFAULT 'PENDENTE',
  "tentativas" INTEGER NOT NULL DEFAULT 0,
  "proximaTentativaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "bloqueadoAte" TIMESTAMPTZ(3),
  "identificadorExterno" TEXT,
  "erroCodigo" TEXT,
  "criadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "enviadaEm" TIMESTAMPTZ(3),
  CONSTRAINT "EntregaMensagemWhatsApp_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EntregaMensagemWhatsApp_tentativas_check"
    CHECK ("tentativas" >= 0 AND "tentativas" <= 3),
  CONSTRAINT "EntregaMensagemWhatsApp_numero_check"
    CHECK (char_length("numeroTelefone") BETWEEN 8 AND 20),
  CONSTRAINT "EntregaMensagemWhatsApp_texto_check"
    CHECK (char_length("texto") BETWEEN 1 AND 4096)
);

CREATE UNIQUE INDEX "EntregaMensagemWhatsApp_chaveIdempotencia_key"
ON "EntregaMensagemWhatsApp"("chaveIdempotencia");

CREATE UNIQUE INDEX "EntregaMensagemWhatsApp_eventoWhatsAppRecebidoId_key"
ON "EntregaMensagemWhatsApp"("eventoWhatsAppRecebidoId");

CREATE INDEX "EntregaMensagemWhatsApp_estado_proxima_bloqueio_idx"
ON "EntregaMensagemWhatsApp"("estado", "proximaTentativaEm", "bloqueadoAte");

ALTER TABLE "EntregaMensagemWhatsApp"
ADD CONSTRAINT "EntregaMensagemWhatsApp_integracaoWhatsAppId_fkey"
FOREIGN KEY ("integracaoWhatsAppId") REFERENCES "IntegracaoWhatsApp"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EntregaMensagemWhatsApp"
ADD CONSTRAINT "EntregaMensagemWhatsApp_eventoWhatsAppRecebidoId_fkey"
FOREIGN KEY ("eventoWhatsAppRecebidoId") REFERENCES "EventoWhatsAppRecebido"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
