import { variosBancos } from "@/compartilhado/config-bancos";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { garantirIndicesIniciais } from "@/compartilhado/indices-bancos";
import { obterPrisma } from "@/compartilhado/prisma";
import type { Prisma } from "@/gerado/prisma/client";
import { CATEGORIAS_NEGOCIO_PERMITIDAS } from "@/modulos/perfis/categorias";
import { buscarDiretorioDoRegistro } from "@/modulos/perfis/diretorio-registro";
import { calcularPendenciasPerfil } from "@/modulos/perfis/regras";
import { FILTRO_PERFIS_VISIVEIS } from "@/modulos/perfis/visibilidade";

const TTL_CACHE_DIRETORIO_MS = 30_000;
let cacheDiretorioPublicado: { valor: boolean; expiraEm: number } | null = null;
let versaoCacheDiretorio = 0;

export const inclusaoSituacaoPerfil = {
  servicos: {
    where: { ativo: true },
    select: { regraCobranca: true },
  },
  janelasAtendimento: { select: { id: true } },
  assinatura: true,
} as const;

export function criarFiltroPerfisDiretorio(
  agora = new Date(),
): Prisma.PerfilProfissionalWhereInput[] {
  return [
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
}

export function limparCacheDiretorioPublicado(): void {
  versaoCacheDiretorio += 1;
  cacheDiretorioPublicado = null;
}

export async function possuiPerfisPublicadosNoDiretorio(): Promise<boolean> {
  const agoraMs = Date.now();
  if (cacheDiretorioPublicado && cacheDiretorioPublicado.expiraEm > agoraMs) {
    return cacheDiretorioPublicado.valor;
  }

  const versaoInicial = versaoCacheDiretorio;

  try {
    const agora = new Date(agoraMs);
    const emVariosBancos = variosBancos();
    if (emVariosBancos) {
      await garantirIndicesIniciais();
    }

    const possui = emVariosBancos
      ? buscarDiretorioDoRegistro(
          {
            categoria: null,
            cidade: null,
            busca: null,
            paginacao: { pagina: 1, itensPorPagina: 1 },
          },
          agora,
        ).totalItens > 0
      : (await (
          await obterPrisma()
        ).perfilProfissional.findFirst({
          where: { AND: criarFiltroPerfisDiretorio(agora) },
          select: { id: true },
        })) !== null;

    if (versaoInicial === versaoCacheDiretorio) {
      cacheDiretorioPublicado = {
        valor: possui,
        expiraEm: Date.now() + TTL_CACHE_DIRETORIO_MS,
      };
    }
    return possui;
  } catch {
    return false;
  }
}

export function obterPendenciasDoRegistro(
  perfil: {
    nomePublico: string;
    categoria: string;
    telefoneWhatsapp: string;
    cidade: string;
    estado: string;
    instrucoesCobrancaExterna: string | null;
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
  },
  agora = new Date(),
) {
  return calcularPendenciasPerfil({
    ...perfil,
    possuiServicoAtivo: perfil.servicos.length > 0,
    possuiServicoComAntecipacao: perfil.servicos.some(
      ({ regraCobranca }) => regraCobranca !== "PRESENCIAL",
    ),
    possuiJanelaAtendimento: perfil.janelasAtendimento.length > 0,
    agora,
  });
}

export async function obterPerfilPublicavelPorSlug(slug: string) {
  const perfil = await (await obterPrisma({tipo:"slug",valor:slug})).perfilProfissional.findUnique({
    where: { slug },
    include: inclusaoSituacaoPerfil,
  });

  if (!perfil || obterPendenciasDoRegistro(perfil).length > 0) {
    throw new ErroAplicacao(
      "NAO_ENCONTRADO",
      "O perfil profissional não está disponível.",
    );
  }

  return perfil;
}

export async function perfilPermiteIndexacao(slug: string): Promise<boolean> {
  try {
  const perfil = await (await obterPrisma({tipo:"slug",valor:slug})).perfilProfissional.findFirst({
    where: { slug, ...FILTRO_PERFIS_VISIVEIS },
    select: { id: true },
  });

  return perfil !== null;
  } catch (erro) {
    if (erro instanceof ErroAplicacao && erro.codigo === "NAO_ENCONTRADO") return false;
    throw erro;
  }
}
