-- A categoria passa a ser texto para permitir ampliar o diretório sem alterar enum.
ALTER TABLE "PerfilProfissional"
ALTER COLUMN "categoria" TYPE TEXT
USING "categoria"::TEXT;

DROP TYPE "CategoriaProfissional";

CREATE INDEX "PerfilProfissional_categoria_idx"
ON "PerfilProfissional"("categoria");

CREATE INDEX "PerfilProfissional_cidade_estado_idx"
ON "PerfilProfissional"("cidade", "estado");

-- Google Agenda e os modelos provisórios do WhatsApp não fazem parte do MVP.
DROP TABLE IF EXISTS "IntegracaoGoogleAgenda";
ALTER TABLE "Reserva" DROP COLUMN IF EXISTS "googleEventId";
DROP TABLE IF EXISTS "MensagemProcessadaWhatsApp";
DROP TABLE IF EXISTS "SessaoWhatsApp";

DROP INDEX "Reserva_perfilProfissionalId_estado_idx";
CREATE INDEX "Reserva_perfilProfissionalId_estado_inicio_idx"
ON "Reserva"("perfilProfissionalId", "estado", "inicio");
