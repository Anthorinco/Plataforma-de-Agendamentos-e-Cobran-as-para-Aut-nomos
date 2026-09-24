ALTER TABLE "PerfilProfissional" ADD COLUMN "corDestaque" TEXT NOT NULL DEFAULT '#D97706';

CREATE TABLE "ClienteProfissional" (
  "id" TEXT NOT NULL,
  "perfilProfissionalId" TEXT NOT NULL,
  "telefoneWhatsapp" TEXT NOT NULL,
  "observacoes" TEXT NOT NULL DEFAULT '',
  "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ClienteProfissional_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClienteProfissional_perfilProfissionalId_telefoneWhatsapp_key"
  ON "ClienteProfissional"("perfilProfissionalId", "telefoneWhatsapp");

ALTER TABLE "ClienteProfissional" ADD CONSTRAINT "ClienteProfissional_perfilProfissionalId_fkey"
  FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
