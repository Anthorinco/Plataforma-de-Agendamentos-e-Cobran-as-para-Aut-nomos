ALTER TABLE "Avaliacao" ADD COLUMN "reservaId" TEXT;
CREATE UNIQUE INDEX "Avaliacao_reservaId_key" ON "Avaliacao"("reservaId");
ALTER TABLE "Avaliacao" ADD CONSTRAINT "Avaliacao_reservaId_fkey" FOREIGN KEY ("reservaId") REFERENCES "Reserva"("id") ON DELETE SET NULL ON UPDATE CASCADE;
