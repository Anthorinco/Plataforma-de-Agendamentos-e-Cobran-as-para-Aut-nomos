"use client";

import {
  ArrowRightIcon,
  LoaderCircleIcon,
  MapPinIcon,
  SearchIcon,
  StarIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { criarControleUltimaResposta } from "@/compartilhado/ultima-resposta";
import { ErroConteudo, EstadoVazio } from "@/componentes/estado-conteudo";
import { Avatar, AvatarFallback, AvatarImage } from "@/componentes/ui/avatar";
import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import { Skeleton } from "@/componentes/ui/skeleton";
import { buscarDiretorioAction } from "@/modulos/perfis/acoes";
import {
  OPCOES_CATEGORIA_PROFISSIONAL,
  ehCategoriaPadrao,
  obterRotuloCategoriaProfissional,
} from "@/modulos/perfis/categorias";
import {
  type BuscarDiretorioInput,
  type CategoriaProfissional,
  type PaginaPerfisDiretorioDTO,
  type PerfilDiretorioDTO,
} from "@/modulos/perfis/contratos";

export type FiltrosIniciaisDiretorio = Readonly<{
  busca: string;
  cidade: string;
  categoria: CategoriaProfissional | null;
  pagina: number;
}>;

function obterIniciais(nome: string) {
  return nome
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();
}

function sincronizarFiltrosNaUrl(input: BuscarDiretorioInput) {
  const url = new URL(window.location.href);
  const valores: ReadonlyArray<readonly [string, string | null]> = [
    ["busca", input.busca],
    ["cidade", input.cidade],
    ["categoria", input.categoria],
    [
      "pagina",
      input.paginacao.pagina > 1 ? String(input.paginacao.pagina) : null,
    ],
  ];

  for (const [chave, valor] of valores) {
    if (valor) url.searchParams.set(chave, valor);
    else url.searchParams.delete(chave);
  }
  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
}

function CartaoProfissional({
  perfil,
}: Readonly<{ perfil: PerfilDiretorioDTO }>) {
  return (
    <Link
      href={`/p/${perfil.slug}`}
      className="group flex min-w-0 items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <Avatar
        className="size-14 ring-1 ring-border"
        aria-label={`Foto de ${perfil.nomePublico}`}
      >
        {perfil.fotoUrl ? (
          <AvatarImage src={perfil.fotoUrl} alt="" className="object-cover" />
        ) : null}
        <AvatarFallback className="font-semibold text-muted-foreground">
          {obterIniciais(perfil.nomePublico)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <h2 className="line-clamp-2 font-display font-semibold leading-snug text-foreground group-hover:text-primary">
          {perfil.nomePublico}
        </h2>
        <div className="mt-1">
          <Badge variant="secondary" className="text-xs font-normal">
            {obterRotuloCategoriaProfissional(perfil.categoria)}
          </Badge>
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-sm text-muted-foreground">
          <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {perfil.cidade}, {perfil.estado}
          </span>
        </p>
        <div className="mt-2 text-sm font-medium">
          {perfil.mediaAvaliacoes === null ? (
            <span className="text-xs font-normal text-muted-foreground">
              Novo na plataforma
            </span>
          ) : (
            <p className="flex items-center gap-1.5 text-foreground">
              <StarIcon
                className="size-4 shrink-0 fill-amber-500 text-amber-500"
                aria-hidden="true"
              />
              <span>
                {perfil.mediaAvaliacoes.toFixed(1)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  ({perfil.quantidadeAvaliacoes}{" "}
                  {perfil.quantidadeAvaliacoes === 1 ? "avaliação" : "avaliações"}
                  )
                </span>
              </span>
            </p>
          )}
        </div>
        <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary">
          Ver perfil <ArrowRightIcon className="size-4" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export function DiretorioProfissionais({
  resultadoInicial,
  filtrosIniciais,
}: Readonly<{
  resultadoInicial: ResultadoAction<PaginaPerfisDiretorioDTO>;
  filtrosIniciais: FiltrosIniciaisDiretorio;
}>) {
  const [resultado, setResultado] = useState(resultadoInicial);
  const [busca, setBusca] = useState(filtrosIniciais.busca);
  const [cidade, setCidade] = useState(filtrosIniciais.cidade);
  const [categoria, setCategoria] = useState<CategoriaProfissional | null>(
    filtrosIniciais.categoria,
  );
  const [pagina, setPagina] = useState(filtrosIniciais.pagina);
  const [pendente, iniciarTransicao] = useTransition();
  const [controleUltimaResposta] = useState(criarControleUltimaResposta);
  const primeiroRender = useRef(true);

  const criarInput = useCallback(
    (): BuscarDiretorioInput => ({
      categoria,
      cidade: cidade.trim() || null,
      busca: busca.trim() || null,
      paginacao: { pagina, itensPorPagina: 12 },
    }),
    [busca, categoria, cidade, pagina],
  );

  const executarBusca = useCallback(
    (input: BuscarDiretorioInput) => {
      const aplicarSeAtual = controleUltimaResposta.iniciar();
      iniciarTransicao(async () => {
        let novoResultado: ResultadoAction<PaginaPerfisDiretorioDTO>;
        try {
          novoResultado = await buscarDiretorioAction(input);
        } catch {
          novoResultado = {
            sucesso: false,
            erro: {
              codigo: "ERRO_INTERNO",
              mensagem:
                "Não foi possível atualizar o diretório. Tente novamente.",
              campos: [],
            },
          };
        }
        aplicarSeAtual(() => setResultado(novoResultado));
      });
    },
    [controleUltimaResposta],
  );

  useEffect(() => {
    const input = criarInput();
    sincronizarFiltrosNaUrl(input);

    if (primeiroRender.current) {
      primeiroRender.current = false;
      return;
    }

    const temporizador = window.setTimeout(() => executarBusca(input), 280);
    return () => window.clearTimeout(temporizador);
  }, [criarInput, executarBusca]);

  function alterarCategoria(novaCategoria: CategoriaProfissional | null) {
    setCategoria(novaCategoria);
    setPagina(1);
  }

  function alterarBusca(novoTexto: string) {
    setBusca(novoTexto);
    setPagina(1);
  }

  function alterarCidade(novoTexto: string) {
    setCidade(novoTexto);
    setPagina(1);
  }

  function limparFiltros() {
    setBusca("");
    setCidade("");
    setCategoria(null);
    setPagina(1);
  }

  const temFiltroAtivo = Boolean(busca || cidade || categoria);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-card p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_auto] lg:items-end">
          <div className="grid gap-2">
            <Label htmlFor="busca">Nome ou perfil profissional</Label>
            <div className="relative">
              <SearchIcon
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="busca"
                name="busca"
                value={busca}
                onChange={(evento) => alterarBusca(evento.target.value)}
                autoComplete="off"
                className="min-h-11 pl-9 pr-11"
                placeholder="Ex.: João ou Fine Line…"
              />
              {busca ? (
                <button
                  type="button"
                  onClick={() => alterarBusca("")}
                  className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center text-muted-foreground hover:text-foreground"
                  aria-label="Limpar busca"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="cidade">Cidade</Label>
            <div className="relative">
              <MapPinIcon
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="cidade"
                name="cidade"
                value={cidade}
                onChange={(evento) => alterarCidade(evento.target.value)}
                autoComplete="address-level2"
                className="min-h-11 pl-9 pr-11"
                placeholder="Ex.: Maceió…"
              />
              {cidade ? (
                <button
                  type="button"
                  onClick={() => alterarCidade("")}
                  className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center text-muted-foreground hover:text-foreground"
                  aria-label="Limpar cidade"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="categoria-diretorio">Categoria ou profissão</Label>
            <select
              id="categoria-diretorio"
              name="categoria"
              value={categoria ?? ""}
              onChange={(evento) => {
                const valor = evento.target.value;
                alterarCategoria(ehCategoriaPadrao(valor) ? valor : null);
              }}
              className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas as categorias</option>
              {OPCOES_CATEGORIA_PROFISSIONAL.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.rotulo}
                </option>
              ))}
            </select>
          </div>

          {temFiltroAtivo ? (
            <Button
              variant="outline"
              onClick={limparFiltros}
              className="min-h-11"
            >
              <XIcon aria-hidden="true" />
              Limpar
            </Button>
          ) : null}
        </div>

        <div className="mt-3 min-h-5" aria-live="polite">
          {pendente ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <LoaderCircleIcon
                className="size-3.5 animate-spin text-primary"
                aria-hidden="true"
              />
              Atualizando resultados…
            </p>
          ) : null}
        </div>
      </div>

      <div aria-busy={pendente}>
        {!resultado.sucesso ? (
          <ErroConteudo
            erro={resultado.erro}
            tentarNovamente={() => executarBusca(criarInput())}
          />
        ) : resultado.dados.itens.length === 0 ? (
          <EstadoVazio
            titulo="Nenhum profissional encontrado"
            descricao={
              temFiltroAtivo
                ? "Não encontramos profissionais com esses filtros. Tente outros termos ou limpe a busca."
                : "Nenhum profissional com agenda disponível no momento."
            }
            acao={
              temFiltroAtivo ? (
                <Button variant="outline" onClick={limparFiltros}>
                  Limpar filtros
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              Mostrando <strong>{resultado.dados.itens.length}</strong> de{" "}
              <strong>{resultado.dados.totalItens}</strong>{" "}
              {resultado.dados.totalItens === 1
                ? "profissional"
                : "profissionais"}
            </p>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {resultado.dados.itens.map((perfil) => (
                <CartaoProfissional key={perfil.slug} perfil={perfil} />
              ))}
            </div>

            {resultado.dados.totalPaginas > 1 ? (
              <nav
                className="flex items-center justify-center gap-2 pt-6"
                aria-label="Paginação do diretório"
              >
                <Button
                  variant="outline"
                  disabled={pagina <= 1 || pendente}
                  onClick={() => setPagina((atual) => Math.max(1, atual - 1))}
                  className="min-h-11"
                >
                  Anterior
                </Button>
                <span className="px-2 text-sm text-muted-foreground">
                  Página {resultado.dados.pagina} de{" "}
                  {resultado.dados.totalPaginas}
                </span>
                <Button
                  variant="outline"
                  disabled={pagina >= resultado.dados.totalPaginas || pendente}
                  onClick={() =>
                    setPagina((atual) =>
                      Math.min(resultado.dados.totalPaginas, atual + 1),
                    )
                  }
                  className="min-h-11"
                >
                  Próxima
                </Button>
              </nav>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

export function EsqueletoDiretorio() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-36 w-full rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {["esq-1", "esq-2", "esq-3", "esq-4", "esq-5", "esq-6"].map((id) => (
          <div
            key={id}
            className="flex items-center gap-4 rounded-lg border p-4"
          >
            <Skeleton className="size-14 shrink-0 rounded-full" />
            <div className="grid flex-1 gap-3">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="mt-1 h-4 w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
