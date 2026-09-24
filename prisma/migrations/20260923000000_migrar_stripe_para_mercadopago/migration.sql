-- Preserva os identificadores e eventos antigos para auditoria antes de remover
-- as colunas Stripe. Não converte assinaturas Stripe em assinaturas Mercado Pago.
CREATE TABLE IF NOT EXISTS "ArquivoMigracaoStripe" (
  "id" TEXT PRIMARY KEY,
  "origem" TEXT NOT NULL,
  "dados" JSONB NOT NULL,
  "arquivadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'Assinatura' AND column_name = 'stripeCustomerId') THEN
    INSERT INTO "ArquivoMigracaoStripe" ("id", "origem", "dados")
    SELECT 'assinatura:' || "id", 'Assinatura', jsonb_build_object(
      'perfilProfissionalId', "perfilProfissionalId",
      'stripeCustomerId', "stripeCustomerId",
      'stripeSubscriptionId', "stripeSubscriptionId",
      'estado', "estado",
      'fimPeriodoAtual', "fimPeriodoAtual",
      'ultimoEventoStripeId', "ultimoEventoStripeId",
      'ultimoEventoStripeCriadoEm', "ultimoEventoStripeCriadoEm"
    )
    FROM "Assinatura"
    WHERE "stripeCustomerId" IS NOT NULL OR "stripeSubscriptionId" IS NOT NULL
    ON CONFLICT ("id") DO NOTHING;
  END IF;

  IF to_regclass('"EventoStripeRecebido"') IS NOT NULL THEN
    INSERT INTO "ArquivoMigracaoStripe" ("id", "origem", "dados")
    SELECT 'evento:' || "id", 'EventoStripeRecebido', to_jsonb(e)
    FROM "EventoStripeRecebido" e
    WHERE true
    ON CONFLICT ("id") DO NOTHING;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'EstadoEventoMercadoPago') THEN
    CREATE TYPE "EstadoEventoMercadoPago" AS ENUM ('RECEBIDO', 'PROCESSANDO', 'PROCESSADO', 'IGNORADO', 'FALHOU');
  END IF;
END $$;

ALTER TABLE "Assinatura"
  ADD COLUMN IF NOT EXISTS "mercadoPagoPayerId" TEXT,
  ADD COLUMN IF NOT EXISTS "mercadoPagoPreapprovalId" TEXT,
  ADD COLUMN IF NOT EXISTS "ultimoEventoMercadoPagoId" TEXT,
  ADD COLUMN IF NOT EXISTS "ultimoEventoMercadoPagoCriadoEm" TIMESTAMPTZ(3);

-- Um mesmo pagador pode manter assinaturas para perfis profissionais distintos.
DROP INDEX IF EXISTS "Assinatura_mercadoPagoPayerId_key";
CREATE UNIQUE INDEX IF NOT EXISTS "Assinatura_mercadoPagoPreapprovalId_key" ON "Assinatura"("mercadoPagoPreapprovalId");

-- Uma migração manual anterior pode ter renomeado stripeCustomerId para
-- mercadoPagoPayerId. O prefixo cus_ é Stripe; nunca deve identificar pagador MP.
INSERT INTO "ArquivoMigracaoStripe" ("id", "origem", "dados")
SELECT 'pagador-legado:' || "id", 'Assinatura', jsonb_build_object(
  'perfilProfissionalId', "perfilProfissionalId",
  'stripeCustomerId', "mercadoPagoPayerId"
)
FROM "Assinatura"
WHERE left("mercadoPagoPayerId", 4) = 'cus_'
ON CONFLICT ("id") DO NOTHING;

UPDATE "Assinatura" SET "mercadoPagoPayerId" = NULL
WHERE left("mercadoPagoPayerId", 4) = 'cus_';

CREATE TABLE IF NOT EXISTS "EventoMercadoPagoRecebido" (
  "id" TEXT PRIMARY KEY,
  "tipo" TEXT NOT NULL,
  "objetoId" TEXT,
  "criadoMercadoPagoEm" TIMESTAMPTZ(3),
  "estado" "EstadoEventoMercadoPago" NOT NULL DEFAULT 'RECEBIDO',
  "tentativas" INTEGER NOT NULL DEFAULT 0,
  "bloqueadoAte" TIMESTAMPTZ(3),
  "erroCodigo" TEXT,
  "recebidoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processadoEm" TIMESTAMPTZ(3),
  CONSTRAINT "EventoMercadoPagoRecebido_tentativas_check" CHECK ("tentativas" >= 0)
);

CREATE INDEX IF NOT EXISTS "EventoMercadoPagoRecebido_estado_recebidoEm_idx"
  ON "EventoMercadoPagoRecebido"("estado", "recebidoEm");
CREATE INDEX IF NOT EXISTS "EventoMercadoPagoRecebido_objetoId_criadoMercadoPagoEm_idx"
  ON "EventoMercadoPagoRecebido"("objetoId", "criadoMercadoPagoEm");

ALTER TABLE "Assinatura"
  DROP COLUMN IF EXISTS "stripeCustomerId",
  DROP COLUMN IF EXISTS "stripeSubscriptionId",
  DROP COLUMN IF EXISTS "ultimoEventoStripeId",
  DROP COLUMN IF EXISTS "ultimoEventoStripeCriadoEm";
DROP TABLE IF EXISTS "EventoStripeRecebido";
DROP TYPE IF EXISTS "EstadoEventoStripe";
