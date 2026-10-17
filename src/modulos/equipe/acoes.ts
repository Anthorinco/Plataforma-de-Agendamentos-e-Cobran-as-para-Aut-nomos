"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { registrarTentativaPublica } from "@/compartilhado/limite-publico";
import { obterPrisma } from "@/compartilhado/prisma";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import type { DiaDaSemana } from "@/modulos/agenda/contratos";
import type {
  EquipePublicaDTO,
  MembroEquipeDTO,
  SalvarMembroEquipeInput,
} from "@/modulos/equipe/contratos";
import { exigirMembroDoPerfil } from "@/modulos/equipe/consultas";
import {
  listarEquipePublicaSchema,
  salvarMembroEquipeSchema,
} from "@/modulos/equipe/esquemas";
import { obterPerfilPublicavelPorSlug } from "@/modulos/perfis/consultas";

async function carregarMinhaEquipe(
  perfilProfissionalId: string,
): Promise<readonly MembroEquipeDTO[]> {
  const membros = await (await obterPrisma()).membroEquipe.findMany({
    where: { perfilProfissionalId },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }, { id: "asc" }],
    include: {
      servicos: { select: { id: true } },
      janelasAtendimento: {
        orderBy: [{ diaDaSemana: "asc" }, { inicioMinutos: "asc" }],
      },
      bloqueiosAgenda: {
        where: { fim: { gt: new Date() } },
        orderBy: { inicio: "asc" },
      },
    },
  });
  return membros.map((membro) => ({
    id: membro.id,
    nome: membro.nome,
    ativo: membro.ativo,
    atendeTodosServicos: membro.atendeTodosServicos,
    usaGradeDoPerfil: membro.usaGradeDoPerfil,
    servicoIds: membro.servicos.map(({ id }) => id),
    grade: {
      janelas: membro.janelasAtendimento.map(
        ({ id, diaDaSemana, inicioMinutos, fimMinutos }) => ({
          id,
          diaDaSemana: diaDaSemana as DiaDaSemana,
          inicioMinutos,
          fimMinutos,
        }),
      ),
    },
    bloqueios: membro.bloqueiosAgenda.map(({ id, inicio, fim, motivo }) => ({
      id,
      inicio: inicio.toISOString(),
      fim: fim.toISOString(),
      motivo,
    })),
  }));
}

export async function listarMinhaEquipeAction(): Promise<
  ResultadoAction<readonly MembroEquipeDTO[]>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(false);
    return carregarMinhaEquipe(perfil.id);
  });
}

export async function salvarMembroEquipeAction(
  input: SalvarMembroEquipeInput,
): Promise<ResultadoAction<readonly MembroEquipeDTO[]>> {
  return executarComValidacao(
    salvarMembroEquipeSchema,
    input,
    async ({ membroEquipeId, servicoIds, ...dados }) => {
      const perfil = await exigirPerfilProfissional(true);
      await (await obterPrisma()).$transaction(
        async (banco) => {
          if (membroEquipeId)
            await exigirMembroDoPerfil(banco, perfil.id, membroEquipeId);
          const ids = dados.atendeTodosServicos ? [] : servicoIds;
          if (
            ids.length &&
            (await banco.servico.count({
              where: { id: { in: ids }, perfilProfissionalId: perfil.id },
            })) !== ids.length
          ) {
            throw new ErroAplicacao(
              "DADOS_INVALIDOS",
              "Selecione apenas serviços deste estabelecimento.",
            );
          }
          const servicos = { set: ids.map((id) => ({ id })) };
          if (membroEquipeId) {
            await banco.membroEquipe.update({
              where: { id: membroEquipeId },
              data: { ...dados, servicos },
            });
          } else {
            await banco.membroEquipe.create({
              data: {
                ...dados,
                perfilProfissionalId: perfil.id,
                servicos: { connect: ids.map((id) => ({ id })) },
              },
            });
          }
        },
        { isolationLevel: "Serializable" },
      );
      revalidatePath("/painel/equipe");
      revalidatePath("/painel/agenda");
      revalidatePath(`/p/${perfil.slug}`);
      return carregarMinhaEquipe(perfil.id);
    },
  );
}

export async function listarEquipePublicaAction(input: {
  perfilSlug: string;
}): Promise<ResultadoAction<EquipePublicaDTO>> {
  return executarComValidacao(
    listarEquipePublicaSchema,
    input,
    async ({ perfilSlug }) => {
      await registrarTentativaPublica("LISTAR_SERVICOS_PUBLICOS", 120, 15);
      const perfil = await obterPerfilPublicavelPorSlug(perfilSlug);
      const equipe = await (await obterPrisma()).membroEquipe.findMany({
        where: { perfilProfissionalId: perfil.id },
        select: {
          id: true,
          nome: true,
          ativo: true,
          atendeTodosServicos: true,
          servicos: { where: { ativo: true }, select: { id: true } },
        },
        orderBy: [{ nome: "asc" }, { id: "asc" }],
      });
      return {
        habilitada: equipe.length > 0,
        membros: equipe
          .filter(({ ativo }) => ativo)
          .map(({ id, nome, atendeTodosServicos, servicos }) => ({
            id,
            nome,
            atendeTodosServicos,
            servicoIds: servicos.map(({ id }) => id),
          })),
      };
    },
  );
}
