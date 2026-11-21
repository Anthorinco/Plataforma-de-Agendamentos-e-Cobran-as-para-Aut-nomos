import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { criarMetadadosPagina, ROBOTS_NAO_INDEXAR } from "@/compartilhado/seo";

import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { obterEstadoCabecalhoPublico } from "@/componentes/publico/estado-cabecalho-publico";
import { ErroConteudo } from "@/componentes/estado-conteudo";
import { listarAvaliacoesPublicasAction } from "@/modulos/avaliacoes/acoes";
import { FluxoReserva } from "@/modulos/agenda/componentes/fluxo-reserva";
import { obterPerfilPublicoAction } from "@/modulos/perfis/acoes";
import {
  ResumoPerfilPublico,
  SecaoAvaliacoesPublicas,
} from "@/modulos/perfis/componentes/perfil-publico";
import { listarServicosPublicosAction } from "@/modulos/servicos/acoes";
import { listarEquipePublicaAction } from "@/modulos/equipe/acoes";
import { obterRotuloCategoriaProfissional } from "@/modulos/perfis/categorias";
import { obterCoresPerfil } from "@/modulos/perfis/cores-perfil";
import { perfilPermiteIndexacao } from "@/modulos/perfis/consultas";

export const dynamic = "force-dynamic";

type PaginaPerfilProps = Readonly<{
  params: Promise<{ slug: string }>;
}>;

export async function generateMetadata({
  params,
}: PaginaPerfilProps): Promise<Metadata> {
  const { slug } = await params;
  const perfil = await obterPerfilPublicoAction({ slug });
  if (!perfil.sucesso) {
    return {
      title: "Profissional não encontrado",
      robots: { index: false, follow: false },
    };
  }
  const { nomePublico, categoria, cidade, estado, fotoUrl, slug: slugPublico } = perfil.dados;
  const title = `Agende com ${nomePublico} — agendaJá`;
  const description = `${obterRotuloCategoriaProfissional(categoria)} em ${cidade}/${estado}. Escolha o serviço e agende seu horário online.`;
  const indexavel = await perfilPermiteIndexacao(slugPublico);
  return {
    ...criarMetadadosPagina({
      caminho: `/p/${encodeURIComponent(slugPublico)}`,
      titulo: title,
      descricao: description,
      imagemUrl: fotoUrl,
      tituloAbsoluto: true,
    }),
    ...(!indexavel ? { robots: ROBOTS_NAO_INDEXAR } : {}),
  };
}

export default async function PaginaPerfil({ params }: PaginaPerfilProps) {
  const { slug } = await params;

  // Busca o perfil primeiro para validar a existência antes de consultas paralelas
  const [perfil, estadoCabecalho] = await Promise.all([
    obterPerfilPublicoAction({ slug }),
    obterEstadoCabecalhoPublico(),
  ]);

  if (!perfil.sucesso) {
    if (perfil.erro.codigo === "NAO_ENCONTRADO") {
      notFound();
    }
    return (
      <div className="min-h-[100dvh]">
        <CabecalhoPublico {...estadoCabecalho} />
        <main
          id="conteudo-principal"
          className="mx-auto max-w-3xl px-4 py-12 sm:px-6"
        >
          <ErroConteudo erro={perfil.erro} />
        </main>
      </div>
    );
  }

  const [servicos, avaliacoes, equipe] = await Promise.all([
    listarServicosPublicosAction({ perfilSlug: slug }),
    listarAvaliacoesPublicasAction({
      perfilSlug: slug,
      paginacao: { pagina: 1, itensPorPagina: 3 },
    }),
    listarEquipePublicaAction({ perfilSlug: slug }),
  ]);

  const listaAvaliacoes = avaliacoes.sucesso ? avaliacoes.dados.itens : [];
  const erroCarregamentoAvaliacoes = !avaliacoes.sucesso;
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null;

  const cor = obterCoresPerfil(perfil.dados.corDestaque);

  return (
    <div className={cor ? "perfil-publico-tema min-h-[100dvh]" : "min-h-[100dvh]"} style={cor ? { "--marca-light": cor.claro, "--marca-dark": cor.escuro } as CSSProperties : undefined}>
      <CabecalhoPublico {...estadoCabecalho} />
      <main
        id="conteudo-principal"
        className="mx-auto grid w-full max-w-7xl 2xl:max-w-[1536px] gap-6 lg:gap-10 2xl:gap-14 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(32rem,1.25fr)] lg:px-8 lg:py-14"
      >
        <ResumoPerfilPublico
          perfil={perfil.dados}
          avaliacoes={listaAvaliacoes}
          turnstileSiteKey={turnstileSiteKey}
          erroCarregamentoAvaliacoes={erroCarregamentoAvaliacoes}
        />
        <div className="space-y-10">
          {servicos.sucesso && equipe.sucesso ? (
            <FluxoReserva
              perfilSlug={perfil.dados.slug}
              fusoHorario={perfil.dados.fusoHorario}
              cidade={perfil.dados.cidade}
              estado={perfil.dados.estado}
              servicos={servicos.dados}
              equipe={equipe.dados}
              turnstileSiteKey={turnstileSiteKey}
            />
          ) : (
            <ErroConteudo erro={!servicos.sucesso ? servicos.erro : !equipe.sucesso ? equipe.erro : { codigo: "ERRO_INTERNO", mensagem: "Não foi possível carregar o agendamento.", campos: [] }} />
          )}

          {/* No mobile, as avaliações completas aparecem após o fluxo de agendamento */}
          <div className="lg:hidden">
            <SecaoAvaliacoesPublicas
              avaliacoes={listaAvaliacoes}
              turnstileSiteKey={turnstileSiteKey}
              totalAvaliacoes={perfil.dados.quantidadeAvaliacoes}
              erroCarregamento={erroCarregamentoAvaliacoes}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
