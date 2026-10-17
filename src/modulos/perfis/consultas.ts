import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import { calcularPendenciasPerfil } from "@/modulos/perfis/regras";
import { FILTRO_PERFIS_VISIVEIS } from "@/modulos/perfis/visibilidade";

export const inclusaoSituacaoPerfil = {
  servicos: {
    where: { ativo: true },
    select: { regraCobranca: true },
  },
  janelasAtendimento: { select: { id: true } },
  assinatura: true,
} as const;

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
