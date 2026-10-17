"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { registrarTentativaPublica } from "@/compartilhado/limite-publico";
import { obterPrisma } from "@/compartilhado/prisma";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import { obterPerfilPublicavelPorSlug } from "@/modulos/perfis/consultas";
import type {
  AlterarStatusServicoInput,
  ListarServicosPublicosInput,
  SalvarServicoInput,
  ServicoDTO,
} from "@/modulos/servicos/contratos";
import {
  alterarStatusServicoSchema,
  listarServicosPublicosSchema,
  salvarServicoSchema,
} from "@/modulos/servicos/esquemas";

function paraServicoDTO(servico: ServicoDTO): ServicoDTO {
  return {
    id: servico.id,
    nome: servico.nome,
    descricao: servico.descricao,
    duracaoMinutos: servico.duracaoMinutos,
    intervaloAposMinutos: servico.intervaloAposMinutos,
    precoCentavos: servico.precoCentavos,
    regraCobranca: servico.regraCobranca,
    valorSinalCentavos: servico.valorSinalCentavos,
    tipoLocal: servico.tipoLocal,
    ativo: servico.ativo,
  };
}

export async function salvarServicoAction(
  input: SalvarServicoInput,
): Promise<ResultadoAction<ServicoDTO>> {
  return executarComValidacao(salvarServicoSchema, input, async (dados) => {
    const perfil = await exigirPerfilProfissional(true);
    const prisma = await obterPrisma();
    const { servicoId, ...valores } = dados;

    let servico;

    if (servicoId) {
      const existente = await prisma.servico.findFirst({
        where: { id: servicoId, perfilProfissionalId: perfil.id },
      });

      if (!existente) {
        throw new ErroAplicacao(
          "NAO_ENCONTRADO",
          "O serviço não foi encontrado.",
        );
      }

      servico = await prisma.servico.update({
        where: { id: servicoId },
        data: valores,
      });
    } else {
      servico = await prisma.servico.create({
        data: { ...valores, perfilProfissionalId: perfil.id },
      });
    }

    revalidatePath("/painel/servicos");
    revalidatePath(`/p/${perfil.slug}`);
    revalidatePath("/profissionais");

    return paraServicoDTO(servico);
  });
}

export async function alterarStatusServicoAction(
  input: AlterarStatusServicoInput,
): Promise<ResultadoAction<ServicoDTO>> {
  return executarComValidacao(
    alterarStatusServicoSchema,
    input,
    async ({ servicoId, ativo }) => {
      const perfil = await exigirPerfilProfissional(true);
      const prisma = await obterPrisma();
      const existente = await prisma.servico.findFirst({
        where: { id: servicoId, perfilProfissionalId: perfil.id },
      });

      if (!existente) {
        throw new ErroAplicacao(
          "NAO_ENCONTRADO",
          "O serviço não foi encontrado.",
        );
      }

      const servico = await prisma.servico.update({
        where: { id: servicoId },
        data: { ativo },
      });

      revalidatePath("/painel/servicos");
      revalidatePath(`/p/${perfil.slug}`);
      revalidatePath("/profissionais");

      return paraServicoDTO(servico);
    },
  );
}

export async function listarMeusServicosAction(): Promise<
  ResultadoAction<readonly ServicoDTO[]>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(false);
    const servicos = await (await obterPrisma()).servico.findMany({
      where: { perfilProfissionalId: perfil.id },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    });

    return servicos.map(paraServicoDTO);
  });
}

export async function listarServicosPublicosAction(
  input: ListarServicosPublicosInput,
): Promise<ResultadoAction<readonly ServicoDTO[]>> {
  return executarComValidacao(
    listarServicosPublicosSchema,
    input,
    async ({ perfilSlug }) => {
      await registrarTentativaPublica("LISTAR_SERVICOS_PUBLICOS", 120, 15);
      const perfil = await obterPerfilPublicavelPorSlug(perfilSlug);
      const servicos = await (await obterPrisma()).servico.findMany({
        where: { perfilProfissionalId: perfil.id, ativo: true },
        orderBy: { nome: "asc" },
      });

      return servicos.map(paraServicoDTO);
    },
  );
}
