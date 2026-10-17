"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirUsuarioAutenticado } from "@/compartilhado/autenticacao";
import type {
  PaginaDTO,
  ResultadoAction,
} from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { registrarTentativaPublica } from "@/compartilhado/limite-publico";
import { obterPrisma } from "@/compartilhado/prisma";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import type { Prisma } from "@/gerado/prisma/client";
import {
  CATEGORIAS_PADRAO,
  type BuscarDiretorioInput,
  type ItemCategoriaDTO,
  type ObterPerfilPublicoInput,
  type PerfilDiretorioDTO,
  type PerfilProfissionalDTO,
  type PerfilPublicoDTO,
  type SalvarPerfilProfissionalInput,
} from "@/modulos/perfis/contratos";
import {
  inclusaoSituacaoPerfil,
  obterPendenciasDoRegistro,
  obterPerfilPublicavelPorSlug,
} from "@/modulos/perfis/consultas";
import {
  buscarDiretorioSchema,
  obterPerfilPublicoSchema,
  salvarPerfilProfissionalSchema,
} from "@/modulos/perfis/esquemas";
import { assinaturaPermiteReservas } from "@/modulos/perfis/regras";
import { CATEGORIAS_ANTIGAS_SALAO, CATEGORIAS_NEGOCIO_PERMITIDAS, normalizarCategoriaNegocio } from "@/modulos/perfis/categorias";
import { botWhatsAppEstaHabilitado } from "@/modulos/integracoes/whatsapp/configuracao";
import { FILTRO_PERFIS_VISIVEIS } from "@/modulos/perfis/visibilidade";
import { variosBancos } from "@/compartilhado/config-bancos";
import { buscarDiretorioDoRegistro } from "@/modulos/perfis/diretorio-registro";

type PerfilComSituacao = {
  id: string;
  slug: string;
  nomePublico: string;
  categoria: string;
  biografia: string | null;
  fotoUrl: string | null;
  corDestaque: string;
  corDestaquePersonalizada: boolean;
  telefoneWhatsapp: string;
  instagram: string | null;
  enderecoCompleto: string | null;
  instrucoesCobrancaExterna: string | null;
  cidade: string;
  estado: string;
  fusoHorario: string;
  antecedenciaMinimaMinutos: number;
  janelaAgendamentoDias: number;
  servicos: readonly { regraCobranca: string }[];
  janelasAtendimento: readonly { id: string }[];
  assinatura: {
    estado:
      | "TESTE_ATIVO"
      | "ATIVA"
      | "PAGAMENTO_ATRASADO"
      | "CANCELAMENTO_AGENDADO"
      | "INATIVA";
    fimTeste: Date;
    fimPeriodoAtual: Date | null;
  } | null;
};

function paraPerfilProfissionalDTO(
  perfil: PerfilComSituacao,
): PerfilProfissionalDTO {
  const pendencias = obterPendenciasDoRegistro(perfil);

  return {
    id: perfil.id,
    slug: perfil.slug,
    nomePublico: perfil.nomePublico,
    categoria: normalizarCategoriaNegocio(perfil.categoria),
    biografia: perfil.biografia,
    fotoUrl: perfil.fotoUrl,
    corDestaque: perfil.corDestaquePersonalizada ? perfil.corDestaque : null,
    telefoneWhatsapp: perfil.telefoneWhatsapp,
    instagram: perfil.instagram,
    enderecoCompleto: perfil.enderecoCompleto,
    instrucoesCobrancaExterna: perfil.instrucoesCobrancaExterna,
    cidade: perfil.cidade,
    estado: perfil.estado,
    fusoHorario: perfil.fusoHorario,
    antecedenciaMinimaMinutos: perfil.antecedenciaMinimaMinutos,
    janelaAgendamentoDias: perfil.janelaAgendamentoDias,
    visivelNoDiretorio: pendencias.length === 0,
    pendencias,
  };
}

export async function salvarPerfilProfissionalAction(
  input: SalvarPerfilProfissionalInput,
): Promise<ResultadoAction<PerfilProfissionalDTO>> {
  return executarComValidacao(
    salvarPerfilProfissionalSchema,
    input,
    async (dados) => {
      const usuario = await exigirUsuarioAutenticado();
      const prisma = await obterPrisma();
      const agora = new Date();

      const perfil = await prisma.$transaction(async (transacao) => {
        const existente = await transacao.perfilProfissional.findUnique({
          where: { clerkUsuarioId: usuario.clerkUsuarioId },
          include: { assinatura: true },
        });

        if (
          existente?.assinatura &&
          !assinaturaPermiteReservas(existente.assinatura, agora)
        ) {
          throw new ErroAplicacao(
            "ASSINATURA_INATIVA",
            "Seu painel está em modo somente leitura.",
          );
        }

        const salvo = await transacao.perfilProfissional.upsert({
          where: { clerkUsuarioId: usuario.clerkUsuarioId },
          create: {
            ...dados,
            corDestaque: dados.corDestaque ?? "#D97706",
            corDestaquePersonalizada: dados.corDestaque !== null,
            clerkUsuarioId: usuario.clerkUsuarioId,
            fotoUrl: usuario.fotoUrl,
          },
          update: { ...dados, corDestaque: dados.corDestaque ?? "#D97706", corDestaquePersonalizada: dados.corDestaque !== null, fotoUrl: usuario.fotoUrl },
        });

        await transacao.assinatura.upsert({
          where: { perfilProfissionalId: salvo.id },
          create: {
            perfilProfissionalId: salvo.id,
            inicioTeste: agora,
            fimTeste: new Date(agora.getTime() + 14 * 24 * 60 * 60 * 1_000),
          },
          update: {},
        });

        return transacao.perfilProfissional.findUniqueOrThrow({
          where: { id: salvo.id },
          include: inclusaoSituacaoPerfil,
        });
      });

      revalidatePath("/painel/perfil");
      revalidatePath(`/p/${perfil.slug}`);
      revalidatePath("/profissionais");

      return paraPerfilProfissionalDTO(perfil);
    },
    { novoPerfil: true },
  );
}

export async function obterMeuPerfilProfissionalAction(): Promise<
  ResultadoAction<PerfilProfissionalDTO | null>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const usuario = await exigirUsuarioAutenticado();
    const perfil = await (await obterPrisma()).perfilProfissional.findUnique({
      where: { clerkUsuarioId: usuario.clerkUsuarioId },
      include: inclusaoSituacaoPerfil,
    });

    return perfil ? paraPerfilProfissionalDTO(perfil) : null;
  });
}
export async function buscarDiretorioAction(
  input: BuscarDiretorioInput,
): Promise<ResultadoAction<PaginaDTO<PerfilDiretorioDTO>>> {
  return executarComValidacao(buscarDiretorioSchema, input, async (dados) => {
    await registrarTentativaPublica("BUSCAR_DIRETORIO", 120, 15);
    if (variosBancos()) return buscarDiretorioDoRegistro(dados);
    const prisma = await obterPrisma();
    const agora = new Date();
    const condicoesAnd: Prisma.PerfilProfissionalWhereInput[] = [
      { categoria: { in: CATEGORIAS_NEGOCIO_PERMITIDAS } },
      { servicos: { some: { ativo: true } } },
      { janelasAtendimento: { some: {} } },
      FILTRO_PERFIS_VISIVEIS,
      {
        OR: [
          {
            servicos: {
              none: {
                ativo: true,
                regraCobranca: { in: ["SINAL", "INTEGRAL_ANTECIPADO"] },
              },
            },
          },
          { instrucoesCobrancaExterna: { not: null } },
        ],
      },
      {
        assinatura: {
          is: {
            OR: [
              {
                estado: "ATIVA",
                OR: [
                  { mercadoPagoPreapprovalId: null },
                  { fimPeriodoAtual: { gt: agora } },
                ],
              },
              { estado: "TESTE_ATIVO", fimTeste: { gt: agora } },
              {
                estado: "CANCELAMENTO_AGENDADO",
                fimPeriodoAtual: { gt: agora },
              },
            ],
          },
        },
      },
    ];

    if (dados.categoria) {
      condicoesAnd.push({
        categoria: dados.categoria === "SALAO_BELEZA"
          ? { in: ["SALAO_BELEZA", ...CATEGORIAS_ANTIGAS_SALAO] }
          : { equals: dados.categoria, mode: "insensitive" },
      });
    }

    if (dados.cidade) {
      condicoesAnd.push({
        cidade: { contains: dados.cidade, mode: "insensitive" },
      });
    }

    if (dados.busca) {
      condicoesAnd.push({
        OR: [
          { nomePublico: { contains: dados.busca, mode: "insensitive" } },
          { cidade: { contains: dados.busca, mode: "insensitive" } },
          { categoria: { contains: dados.busca, mode: "insensitive" } },
          { biografia: { contains: dados.busca, mode: "insensitive" } },
        ],
      });
    }

    const where: Prisma.PerfilProfissionalWhereInput = {
      AND: condicoesAnd,
    };
    const skip = (dados.paginacao.pagina - 1) * dados.paginacao.itensPorPagina;
    const [totalItens, perfis] = await prisma.$transaction([
      prisma.perfilProfissional.count({ where }),
      prisma.perfilProfissional.findMany({
        where,
        skip,
        take: dados.paginacao.itensPorPagina,
        orderBy: { nomePublico: "asc" },
        select: {
          id: true,
          slug: true,
          nomePublico: true,
          categoria: true,
          fotoUrl: true,
          cidade: true,
          estado: true,
        },
      }),
    ]);

    const agregacoes = perfis.length
      ? await prisma.avaliacao.groupBy({
          by: ["perfilProfissionalId"],
          where: { perfilProfissionalId: { in: perfis.map(({ id }) => id) } },
          _avg: { nota: true },
          _count: { _all: true },
        })
      : [];
    const avaliacaoPorPerfil = new Map(
      agregacoes.map((item) => [item.perfilProfissionalId, item]),
    );

    const itens = perfis.map<PerfilDiretorioDTO>((perfil) => {
      const avaliacao = avaliacaoPorPerfil.get(perfil.id);
      return {
        slug: perfil.slug,
        nomePublico: perfil.nomePublico,
        categoria: normalizarCategoriaNegocio(perfil.categoria),
        fotoUrl: perfil.fotoUrl,
        cidade: perfil.cidade,
        estado: perfil.estado,
        mediaAvaliacoes: avaliacao?._avg.nota ?? null,
        quantidadeAvaliacoes: avaliacao?._count._all ?? 0,
      };
    });

    return {
      itens,
      pagina: dados.paginacao.pagina,
      itensPorPagina: dados.paginacao.itensPorPagina,
      totalItens,
      totalPaginas: Math.ceil(totalItens / dados.paginacao.itensPorPagina),
    };
  });
}

export async function obterPerfilPublicoAction(
  input: ObterPerfilPublicoInput,
): Promise<ResultadoAction<PerfilPublicoDTO>> {
  return executarComValidacao(
    obterPerfilPublicoSchema,
    input,
    async ({ slug }) => {
      await registrarTentativaPublica("OBTER_PERFIL_PUBLICO", 120, 15);
      const perfil = await obterPerfilPublicavelPorSlug(slug);
      const [integracao, agregacaoAvaliacoes] = await Promise.all([
        (await obterPrisma()).integracaoWhatsApp.findUnique({
          where: { perfilProfissionalId: perfil.id },
          select: {
            estado: true,
            botAtivo: true,
            numeroConectado: true,
            codigoAtivacaoPublico: true,
          },
        }),
        (await obterPrisma()).avaliacao.aggregate({
          where: { perfilProfissionalId: perfil.id },
          _avg: { nota: true },
          _count: { _all: true },
        }),
      ]);
      const numeroAtendimento =
        integracao?.numeroConectado?.replace(/\D/g, "") ?? "";
      const botHabilitado =
        botWhatsAppEstaHabilitado() &&
        integracao?.estado === "CONECTADA" &&
        integracao.botAtivo &&
        numeroAtendimento.length >= 10;

      const numeroWhatsappDireto =
        perfil.telefoneWhatsapp?.replace(/\D/g, "") ?? "";

      const urlAtendimentoWhatsapp = botHabilitado
        ? `https://wa.me/${numeroAtendimento}?text=${encodeURIComponent(`AGENDAJA ${integracao.codigoAtivacaoPublico} (Necessário enviar essa mensagem para ativar o bot de atendimento)`)}`
        : numeroWhatsappDireto.length >= 10
          ? `https://wa.me/${numeroWhatsappDireto}?text=${encodeURIComponent(`Olá, ${perfil.nomePublico}! Gostaria de agendar um horário.`)}`
          : null;

      return {
        slug: perfil.slug,
        nomePublico: perfil.nomePublico,
        categoria: normalizarCategoriaNegocio(perfil.categoria),
        biografia: perfil.biografia,
        fotoUrl: perfil.fotoUrl,
        corDestaque: perfil.corDestaquePersonalizada ? perfil.corDestaque : null,
        telefoneWhatsapp: perfil.telefoneWhatsapp,
        instagram: perfil.instagram,
        enderecoCompleto: perfil.enderecoCompleto,
        cidade: perfil.cidade,
        estado: perfil.estado,
        fusoHorario: perfil.fusoHorario,
        urlAtendimentoWhatsapp,
        mediaAvaliacoes: agregacaoAvaliacoes._avg.nota ?? null,
        quantidadeAvaliacoes: agregacaoAvaliacoes._count._all,
      };
    },
  );
}

export async function listarCategoriasAction(): Promise<
  ResultadoAction<ItemCategoriaDTO[]>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    return CATEGORIAS_PADRAO.map((padrao) => ({
      id: padrao.id,
      rotulo: padrao.rotulo,
    }));
  });
}
