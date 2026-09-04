import type { Metadata } from "next";

import { CabecalhoPublico } from "@/componentes/cabecalho-publico";
import { RodapePublico } from "@/componentes/rodape-publico";
import { buscarDiretorioAction } from "@/modulos/perfis/acoes";
import { ehCategoriaPadrao } from "@/modulos/perfis/categorias";
import {
  DiretorioProfissionais,
  type FiltrosIniciaisDiretorio,
} from "@/modulos/perfis/componentes/diretorio-profissionais";

export const metadata: Metadata = {
  title: "Profissionais",
  description:
    "Encontre profissionais autônomos de tatuagem, barbearia, estética, saúde e muito mais.",
};

export const dynamic = "force-dynamic";

type PaginaProfissionaisProps = Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>;

function primeiroValor(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? "";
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

  const resultado = await buscarDiretorioAction({
    categoria: filtrosIniciais.categoria,
    cidade: filtrosIniciais.cidade || null,
    busca: filtrosIniciais.busca || null,
    paginacao: { pagina: filtrosIniciais.pagina, itensPorPagina: 12 },
  });

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between">
      <div>
        <CabecalhoPublico />
        <main
          id="conteudo-principal"
          className="mx-auto w-full max-w-7xl 2xl:max-w-[1536px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14"
        >
          <div className="mb-8 max-w-2xl">
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Encontre um profissional
            </h1>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Pesquise por nome, cidade ou profissão e agende seu horário com segurança.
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
