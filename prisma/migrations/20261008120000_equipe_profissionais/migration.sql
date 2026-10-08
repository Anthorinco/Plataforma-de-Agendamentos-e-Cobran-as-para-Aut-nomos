-- Mantém a troca da proteção contra sobreposição e os novos vínculos atômicos.
BEGIN;

-- AlterTable
ALTER TABLE "JanelaAtendimento" ADD COLUMN     "membroEquipeId" TEXT;

-- AlterTable
ALTER TABLE "BloqueioAgenda" ADD COLUMN     "membroEquipeId" TEXT;

-- AlterTable
ALTER TABLE "Reserva" ADD COLUMN     "membroEquipeId" TEXT,
ADD COLUMN     "membroEquipeNome" TEXT;

-- CreateTable
CREATE TABLE "MembroEquipe" (
    "id" TEXT NOT NULL,
    "perfilProfissionalId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "atendeTodosServicos" BOOLEAN NOT NULL DEFAULT true,
    "usaGradeDoPerfil" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MembroEquipe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_MembroEquipeToServico" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_MembroEquipeToServico_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "MembroEquipe_perfilProfissionalId_ativo_idx" ON "MembroEquipe"("perfilProfissionalId", "ativo");

-- CreateIndex
CREATE UNIQUE INDEX "MembroEquipe_id_perfilProfissionalId_key" ON "MembroEquipe"("id", "perfilProfissionalId");

-- CreateIndex
CREATE INDEX "_MembroEquipeToServico_B_index" ON "_MembroEquipeToServico"("B");

-- CreateIndex
CREATE INDEX "JanelaAtendimento_membroEquipeId_diaDaSemana_idx" ON "JanelaAtendimento"("membroEquipeId", "diaDaSemana");

-- CreateIndex
CREATE INDEX "BloqueioAgenda_membroEquipeId_inicio_fim_idx" ON "BloqueioAgenda"("membroEquipeId", "inicio", "fim");

-- CreateIndex
CREATE INDEX "Reserva_membroEquipeId_inicio_fim_idx" ON "Reserva"("membroEquipeId", "inicio", "fim");

-- AddForeignKey
ALTER TABLE "MembroEquipe" ADD CONSTRAINT "MembroEquipe_perfilProfissionalId_fkey" FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JanelaAtendimento" ADD CONSTRAINT "JanelaAtendimento_membroEquipeId_perfilProfissionalId_fkey" FOREIGN KEY ("membroEquipeId", "perfilProfissionalId") REFERENCES "MembroEquipe"("id", "perfilProfissionalId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloqueioAgenda" ADD CONSTRAINT "BloqueioAgenda_membroEquipeId_perfilProfissionalId_fkey" FOREIGN KEY ("membroEquipeId", "perfilProfissionalId") REFERENCES "MembroEquipe"("id", "perfilProfissionalId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_membroEquipeId_perfilProfissionalId_fkey" FOREIGN KEY ("membroEquipeId", "perfilProfissionalId") REFERENCES "MembroEquipe"("id", "perfilProfissionalId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MembroEquipeToServico" ADD CONSTRAINT "_MembroEquipeToServico_A_fkey" FOREIGN KEY ("A") REFERENCES "MembroEquipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MembroEquipeToServico" ADD CONSTRAINT "_MembroEquipeToServico_B_fkey" FOREIGN KEY ("B") REFERENCES "Servico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Substitui a agenda única por recursos independentes. Reservas antigas mantêm
-- o perfil como recurso; a aplicação também as trata como ocupações globais.
ALTER TABLE "Reserva" DROP CONSTRAINT "Reserva_sem_sobreposicao_ativa";
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_sem_sobreposicao_ativa"
EXCLUDE USING GIST (
  "perfilProfissionalId" WITH =,
  (COALESCE("membroEquipeId", 'agenda-do-perfil')) WITH =,
  tstzrange("inicio", "fim", '[)') WITH &&
)
WHERE ("estado" IN (
  'AGUARDANDO_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO',
  'CONFIRMADA', 'ALTERACAO_SOLICITADA'
));

ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_responsavel_com_nome"
CHECK ("membroEquipeId" IS NULL OR "membroEquipeNome" IS NOT NULL);

COMMIT;
