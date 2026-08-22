ALTER TABLE "DenunciaAvaliacao"
ADD COLUMN "notificacaoBloqueadoAte" TIMESTAMPTZ(3);

DROP INDEX "DenunciaAvaliacao_notificacaoSuporteEstado_recebidaEm_idx";

CREATE INDEX "DenunciaAvaliacao_estado_bloqueio_recebida_idx"
ON "DenunciaAvaliacao"(
  "notificacaoSuporteEstado",
  "notificacaoBloqueadoAte",
  "recebidaEm"
);

CREATE UNIQUE INDEX "HistoricoReserva_reservaId_correlacaoId_key"
ON "HistoricoReserva"("reservaId", "correlacaoId");
