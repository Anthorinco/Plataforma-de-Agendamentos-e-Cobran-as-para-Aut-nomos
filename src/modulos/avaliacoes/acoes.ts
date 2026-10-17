"use server";

import { createHmac } from "node:crypto";
import { Prisma } from "@/gerado/prisma/client";

import type {
  PaginaDTO,
  ResultadoAction,
} from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import {
  obterHashOrigemAtual,
  registrarTentativaPublica,
} from "@/compartilhado/limite-publico";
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

function chaveIdempotenciaDenuncia(
  avaliacaoId: string,
  origemHash: string,
  email: string,
  motivo: string,
): string {
  const segredo = process.env.ORIGEM_HMAC_SECRET;
  if (!segredo || segredo.length < 32) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A proteção das entradas públicas não está configurada.",
    );
  }
  return createHmac("sha256", segredo)
    .update(`${avaliacaoId}\u0000${origemHash}\u0000${email}\u0000${motivo}`)
    .digest("hex");
}

export async function listarAvaliacoesPublicasAction(
  input: ListarAvaliacoesInput,
): Promise<ResultadoAction<PaginaDTO<AvaliacaoDTO>>> {
  return executarComValidacao(listarAvaliacoesSchema, input, async (dados) => {
    await registrarTentativaPublica("LISTAR_AVALIACOES", 120, 15);
    const perfil = await obterPerfilPublicavelPorSlug(dados.perfilSlug);
    const prisma = await obterPrisma();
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

    if (!dados.tokenReserva) {
      throw new ErroAplicacao(
        "DADOS_INVALIDOS",
        "Apenas clientes com atendimento concluído podem avaliar o profissional.",
        [{ campo: "tokenReserva", mensagens: ["Comprovante de atendimento concluído é obrigatório."] }],
      );
    }

    const prisma = await obterPrisma();
    const reserva = await prisma.reserva.findUnique({
      where: { tokenPublico: dados.tokenReserva },
      select: { id: true, perfilProfissionalId: true, estado: true },
    });
    if (!reserva || reserva.perfilProfissionalId !== perfil.id || reserva.estado !== "CONCLUIDA") {
      throw new ErroAplicacao(
        "DADOS_INVALIDOS",
        "Apenas clientes com atendimento concluído podem avaliar o profissional.",
        [{ campo: "tokenReserva", mensagens: ["O atendimento não foi concluído ou não pertence a este profissional."] }],
      );
    }

    let avaliacao;
    try {
      avaliacao = await prisma.avaliacao.create({
        data: {
          perfilProfissionalId: perfil.id,
          reservaId: reserva.id,
          nomeAutor: dados.nomeAutor,
          nota: dados.nota,
          comentario: dados.comentario,
        },
      });
    } catch (erro) {
      if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === "P2002") {
        throw new ErroAplicacao("DADOS_INVALIDOS", "Este atendimento já foi avaliado.");
      }
      throw erro;
    }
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
      const prisma = await obterPrisma();
      const origemHash = await obterHashOrigemAtual();
      const avaliacao = await prisma.avaliacao.findUnique({
        where: { id: dados.avaliacaoId },
      });
      if (!avaliacao) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A avaliação não foi encontrada.");
      }
      const chaveIdempotencia = chaveIdempotenciaDenuncia(
        dados.avaliacaoId,
        origemHash,
        dados.emailContato,
        dados.motivo,
      );
      const denuncia = await prisma.denunciaAvaliacao.upsert({
        where: { chaveIdempotencia },
        update: {},
        create: {
          chaveIdempotencia,
          origemHash,
          avaliacaoId: dados.avaliacaoId,
          emailContato: dados.emailContato,
          motivo: dados.motivo,
        },
      });
      if (denuncia.notificacaoSuporteEstado === "ENVIADA") {
        return {
          protocolo: denuncia.protocolo,
          recebidaEm: denuncia.recebidaEm.toISOString(),
        };
      }

      const agora = new Date();
      const bloqueadoAte = new Date(agora.getTime() + 60_000);
      const reivindicada = await prisma.denunciaAvaliacao.updateMany({
        where: {
          id: denuncia.id,
          OR: [
            { notificacaoSuporteEstado: { in: ["PENDENTE", "FALHOU"] } },
            {
              notificacaoSuporteEstado: "PROCESSANDO",
              notificacaoBloqueadoAte: { lte: agora },
            },
          ],
        },
        data: {
          notificacaoSuporteEstado: "PROCESSANDO",
          notificacaoTentativas: { increment: 1 },
          notificacaoBloqueadoAte: bloqueadoAte,
        },
      });
      if (reivindicada.count !== 1) {
        return {
          protocolo: denuncia.protocolo,
          recebidaEm: denuncia.recebidaEm.toISOString(),
        };
      }

      const suporte = process.env.SUPPORT_EMAIL;
      if (!suporte) {
        await prisma.denunciaAvaliacao.update({
          where: { id: denuncia.id },
          data: {
            notificacaoSuporteEstado: "FALHOU",
            notificacaoBloqueadoAte: null,
          },
        });
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "O e-mail de suporte não está configurado.",
        );
      }
      try {
        await enviarEmail({
          para: suporte,
          assunto: `Denúncia de avaliação ${denuncia.protocolo}`,
          texto: `Avaliação: ${dados.avaliacaoId}\nContato: ${dados.emailContato}\nMotivo: ${dados.motivo}`,
          chaveIdempotencia: `denuncia/${denuncia.id}`,
        });
        await prisma.denunciaAvaliacao.update({
          where: { id: denuncia.id },
          data: {
            notificacaoSuporteEstado: "ENVIADA",
            notificacaoBloqueadoAte: null,
          },
        });
      } catch (erro) {
        await prisma.denunciaAvaliacao.update({
          where: { id: denuncia.id },
          data: {
            notificacaoSuporteEstado: "FALHOU",
            notificacaoBloqueadoAte: null,
          },
        });
        throw erro;
      }
      return {
        protocolo: denuncia.protocolo,
        recebidaEm: denuncia.recebidaEm.toISOString(),
      };
    },
  );
}
