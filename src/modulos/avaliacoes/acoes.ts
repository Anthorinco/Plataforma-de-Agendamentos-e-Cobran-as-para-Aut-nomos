"use server";

import type {
  PaginaDTO,
  ResultadoAction,
} from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { registrarTentativaPublica } from "@/compartilhado/limite-publico";
import { obterPrisma } from "@/compartilhado/prisma";
import { enviarEmail } from "@/compartilhado/resend";
import { validarTokenTurnstile } from "@/compartilhado/turnstile";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import type {
  AvaliacaoDTO,
  DenunciaAvaliacaoDTO,
  DenunciarAvaliacaoInput,
  EnviarAvaliacaoInput,
  ListarAvaliacoesInput,
} from "@/modulos/avaliacoes/contratos";
import {
  denunciarAvaliacaoSchema,
  enviarAvaliacaoSchema,
  listarAvaliacoesSchema,
} from "@/modulos/avaliacoes/esquemas";
import { obterPerfilPublicavelPorSlug } from "@/modulos/perfis/consultas";

function paraAvaliacaoDTO(avaliacao: {
  id: string;
  nomeAutor: string;
  nota: number;
  comentario: string;
  publicadaEm: Date;
}): AvaliacaoDTO {
  if (![1, 2, 3, 4, 5].includes(avaliacao.nota)) {
    throw new ErroAplicacao("ERRO_INTERNO", "A avaliação possui nota inválida.");
  }
  return {
    id: avaliacao.id,
    nomeAutor: avaliacao.nomeAutor,
    nota: avaliacao.nota as 1 | 2 | 3 | 4 | 5,
    comentario: avaliacao.comentario,
    publicadaEm: avaliacao.publicadaEm.toISOString(),
  };
}

export async function listarAvaliacoesPublicasAction(
  input: ListarAvaliacoesInput,
): Promise<ResultadoAction<PaginaDTO<AvaliacaoDTO>>> {
  return executarComValidacao(listarAvaliacoesSchema, input, async (dados) => {
    await registrarTentativaPublica("LISTAR_AVALIACOES", 120, 1);
    const perfil = await obterPerfilPublicavelPorSlug(dados.perfilSlug);
    const prisma = obterPrisma();
    const skip = (dados.paginacao.pagina - 1) * dados.paginacao.itensPorPagina;
    const [totalItens, avaliacoes] = await prisma.$transaction([
      prisma.avaliacao.count({ where: { perfilProfissionalId: perfil.id } }),
      prisma.avaliacao.findMany({
        where: { perfilProfissionalId: perfil.id },
        orderBy: { publicadaEm: "desc" },
        skip,
        take: dados.paginacao.itensPorPagina,
      }),
    ]);
    return {
      itens: avaliacoes.map(paraAvaliacaoDTO),
      pagina: dados.paginacao.pagina,
      itensPorPagina: dados.paginacao.itensPorPagina,
      totalItens,
      totalPaginas: Math.ceil(totalItens / dados.paginacao.itensPorPagina),
    };
  });
}

export async function enviarAvaliacaoAction(
  input: EnviarAvaliacaoInput,
): Promise<ResultadoAction<AvaliacaoDTO>> {
  return executarComValidacao(enviarAvaliacaoSchema, input, async (dados) => {
    await registrarTentativaPublica("ENVIAR_AVALIACAO", 5, 60);
    await validarTokenTurnstile(dados.tokenTurnstile);
    const perfil = await obterPerfilPublicavelPorSlug(dados.perfilSlug);
    const avaliacao = await obterPrisma().avaliacao.create({
      data: {
        perfilProfissionalId: perfil.id,
        nomeAutor: dados.nomeAutor,
        nota: dados.nota,
        comentario: dados.comentario,
      },
    });
    return paraAvaliacaoDTO(avaliacao);
  });
}

export async function denunciarAvaliacaoAction(
  input: DenunciarAvaliacaoInput,
): Promise<ResultadoAction<DenunciaAvaliacaoDTO>> {
  return executarComValidacao(
    denunciarAvaliacaoSchema,
    input,
    async (dados) => {
      await registrarTentativaPublica("DENUNCIAR_AVALIACAO", 5, 60);
      await validarTokenTurnstile(dados.tokenTurnstile);
      const prisma = obterPrisma();
      const avaliacao = await prisma.avaliacao.findUnique({
        where: { id: dados.avaliacaoId },
      });
      if (!avaliacao) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A avaliação não foi encontrada.");
      }
      const denuncia = await prisma.denunciaAvaliacao.create({
        data: {
          avaliacaoId: dados.avaliacaoId,
          emailContato: dados.emailContato,
          motivo: dados.motivo,
        },
      });
      const suporte = process.env.SUPPORT_EMAIL;
      if (!suporte) {
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "O e-mail de suporte não está configurado.",
        );
      }
      await enviarEmail({
        para: suporte,
        assunto: `Denúncia de avaliação ${denuncia.protocolo}`,
        texto: `Avaliação: ${dados.avaliacaoId}\nContato: ${dados.emailContato}\nMotivo: ${dados.motivo}`,
        chaveIdempotencia: `denuncia/${denuncia.id}`,
      });
      return {
        protocolo: denuncia.protocolo,
        recebidaEm: denuncia.recebidaEm.toISOString(),
      };
    },
  );
}
