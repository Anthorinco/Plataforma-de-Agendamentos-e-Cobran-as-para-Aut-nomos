-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "CategoriaProfissional" AS ENUM ('TATUAGEM', 'BARBEARIA', 'MAQUIAGEM');

-- CreateEnum
CREATE TYPE "RegraCobranca" AS ENUM ('PRESENCIAL', 'SINAL', 'INTEGRAL_ANTECIPADO');

-- CreateEnum
CREATE TYPE "TipoLocal" AS ENUM ('ENDERECO_FIXO', 'DOMICILIO_CLIENTE', 'LOCAL_COMBINADO');

-- CreateTable
CREATE TABLE "PerfilProfissional" (
    "id" TEXT NOT NULL,
    "clerkUsuarioId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nomePublico" TEXT NOT NULL,
    "categoria" "CategoriaProfissional" NOT NULL,
    "biografia" TEXT,
    "telefoneWhatsapp" TEXT NOT NULL,
    "instagram" TEXT,
    "enderecoCompleto" TEXT,
    "cidade" TEXT NOT NULL,
    "estado" CHAR(2) NOT NULL,
    "fusoHorario" TEXT NOT NULL DEFAULT 'America/Maceio',
    "antecedenciaMinimaMinutos" INTEGER NOT NULL DEFAULT 120,
    "janelaAgendamentoDias" INTEGER NOT NULL DEFAULT 60,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PerfilProfissional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Servico" (
    "id" TEXT NOT NULL,
    "perfilProfissionalId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "duracaoMinutos" INTEGER NOT NULL,
    "intervaloAposMinutos" INTEGER NOT NULL DEFAULT 0,
    "precoCentavos" INTEGER NOT NULL,
    "regraCobranca" "RegraCobranca" NOT NULL,
    "valorSinalCentavos" INTEGER,
    "tipoLocal" "TipoLocal" NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Servico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JanelaAtendimento" (
    "id" TEXT NOT NULL,
    "perfilProfissionalId" TEXT NOT NULL,
    "diaDaSemana" INTEGER NOT NULL,
    "inicioMinutos" INTEGER NOT NULL,
    "fimMinutos" INTEGER NOT NULL,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "JanelaAtendimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BloqueioAgenda" (
    "id" TEXT NOT NULL,
    "perfilProfissionalId" TEXT NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fim" TIMESTAMPTZ(3) NOT NULL,
    "motivo" TEXT,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BloqueioAgenda_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PerfilProfissional_clerkUsuarioId_key" ON "PerfilProfissional"("clerkUsuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "PerfilProfissional_slug_key" ON "PerfilProfissional"("slug");

-- CreateIndex
CREATE INDEX "Servico_perfilProfissionalId_ativo_idx" ON "Servico"("perfilProfissionalId", "ativo");

-- CreateIndex
CREATE INDEX "JanelaAtendimento_perfilProfissionalId_diaDaSemana_idx" ON "JanelaAtendimento"("perfilProfissionalId", "diaDaSemana");

-- CreateIndex
CREATE INDEX "BloqueioAgenda_perfilProfissionalId_inicio_fim_idx" ON "BloqueioAgenda"("perfilProfissionalId", "inicio", "fim");

-- AddForeignKey
ALTER TABLE "Servico" ADD CONSTRAINT "Servico_perfilProfissionalId_fkey" FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JanelaAtendimento" ADD CONSTRAINT "JanelaAtendimento_perfilProfissionalId_fkey" FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloqueioAgenda" ADD CONSTRAINT "BloqueioAgenda_perfilProfissionalId_fkey" FOREIGN KEY ("perfilProfissionalId") REFERENCES "PerfilProfissional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
