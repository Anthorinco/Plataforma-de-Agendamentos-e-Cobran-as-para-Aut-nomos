import type { Metadata } from "next";
import { criarMetadadosPagina, ROBOTS_NAO_INDEXAR } from "@/compartilhado/seo";

import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { obterEstadoCabecalhoPublico } from "@/componentes/publico/estado-cabecalho-publico";
import { RodapePublico } from "@/componentes/publico/rodape-publico";
import { buscarDiretorioAction } from "@/modulos/perfis/acoes";
import { ehCategoriaPadrao } from "@/modulos/perfis/categorias";
import {
  DiretorioProfissionais,
  type FiltrosIniciaisDiretorio,
} from "@/modulos/perfis/componentes/diretorio-profissionais";

export const dynamic = "force-dynamic";

type PaginaProfissionaisProps = Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>;

function primeiroValor(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? "";
}

export async function generateMetadata({
  searchParams,
}: PaginaProfissionaisProps): Promise<Metadata> {
  const parametros = await searchParams;
  const consulta = new URLSearchParams();
  for (const campo of ["busca", "cidade"] as const) {
    const valor = primeiroValor(parametros[campo]);
    if (valor) consulta.set(campo, valor);
  }
  const categoria = primeiroValor(parametros.categoria);
  if (ehCategoriaPadrao(categoria)) consulta.set("categoria", categoria);
  const possuiFiltros = consulta.size > 0;
  const pagina = Number.parseInt(primeiroValor(parametros.pagina), 10);
  if (Number.isInteger(pagina) && pagina > 1) {
    consulta.set("pagina", String(pagina));
  }

  const busca = consulta.toString();
  return {
    ...criarMetadadosPagina({
      caminho: `/profissionais${busca ? `?${busca}` : ""}`,
      titulo: "Encontre barbearias e salões",
      descricao:
        "Encontre barbearias e salões de beleza por nome ou cidade e agende seu horário.",
    }),
    ...(possuiFiltros ? { robots: ROBOTS_NAO_INDEXAR } : {}),
  };
}

export default async function PaginaProfissionais({
  searchParams,
}: PaginaProfissionaisProps) {
  const parametros = await searchParams;
  const paginaInformada = Number.parseInt(primeiroValor(parametros.pagina), 10);
  const categoriaInformada = primeiroValor(parametros.categoria);
  const filtrosIniciais: FiltrosIniciaisDiretorio = {
    busca: primeiroValor(parametros.busca),
    cidade: primeiroValor(parametros.cidade),
    categoria: ehCategoriaPadrao(categoriaInformada)
      ? categoriaInformada
      : null,
    pagina:
      Number.isInteger(paginaInformada) && paginaInformada > 0
        ? paginaInformada
        : 1,
  };

  const [resultado, estadoCabecalho] = await Promise.all([
    buscarDiretorioAction({
      categoria: filtrosIniciais.categoria,
      cidade: filtrosIniciais.cidade || null,
      busca: filtrosIniciais.busca || null,
      paginacao: { pagina: filtrosIniciais.pagina, itensPorPagina: 12 },
    }),
    obterEstadoCabecalhoPublico(),
  ]);

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between">
      <div>
        <CabecalhoPublico {...estadoCabecalho} />
        <main
          id="conteudo-principal"
          className="mx-auto w-full max-w-7xl 2xl:max-w-[1536px] px-4 py-8 sm:px-6 lg:px-8 lg:py-14"
        >
          <div className="mb-6 max-w-2xl lg:mb-8">
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Encontre barbearias e salões perto de você.
            </h1>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Busque por nome, cidade ou tipo de negócio e consulte serviços e horários
              disponíveis.
            </p>
          </div>
          <DiretorioProfissionais
            resultadoInicial={resultado}
            filtrosIniciais={filtrosIniciais}
          />
        </main>
      </div>
      <RodapePublico />
    </div>
  );
}
