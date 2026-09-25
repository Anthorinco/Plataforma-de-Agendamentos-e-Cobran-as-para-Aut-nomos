import {
  ArrowRightIcon,
  AtSignIcon,
  MapPinIcon,
  MessageCircleIcon,
  StarIcon,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/componentes/ui/avatar";
import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";
import { DenunciarAvaliacao } from "@/modulos/avaliacoes/componentes/denunciar-avaliacao";
import type { AvaliacaoDTO } from "@/modulos/avaliacoes/contratos";
import { obterRotuloCategoriaProfissional } from "@/modulos/perfis/categorias";
import type { PerfilPublicoDTO } from "@/modulos/perfis/contratos";

function iniciais(nome: string) {
  return nome
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();
}

export function formatarEnderecoPublico(
  enderecoCompleto: string | null | undefined,
  cidade: string,
  estado: string,
): string {
  const localidade = `${cidade}, ${estado}`;
  if (!enderecoCompleto) {
    return localidade;
  }
  const limpo = enderecoCompleto
    .replace(/,\s*n[º°.]*\s*$/i, "")
    .replace(/,\s*n[uú]mero\s*$/i, "")
    .replace(/,\s*num\b\.?\s*$/i, "")
    .trim();

  if (!limpo) {
    return localidade;
  }

  const contemCidade = limpo.toLowerCase().includes(cidade.toLowerCase());
  if (contemCidade) {
    return limpo;
  }

  return `${limpo} — ${localidade}`;
}

type ResumoPerfilPublicoProps = Readonly<{
  perfil: PerfilPublicoDTO;
  avaliacoes: readonly AvaliacaoDTO[];
  turnstileSiteKey: string | null;
  erroCarregamentoAvaliacoes?: boolean;
}>;

export function SecaoAvaliacoesPublicas({
  avaliacoes,
  turnstileSiteKey,
  totalAvaliacoes = 0,
  erroCarregamento = false,
}: {
  avaliacoes: readonly AvaliacaoDTO[];
  turnstileSiteKey: string | null;
  totalAvaliacoes?: number;
  erroCarregamento?: boolean;
}) {
  const mostrarAmostra = totalAvaliacoes > avaliacoes.length;

  return (
    <section
      className="mt-8 border-t pt-6"
      aria-labelledby="titulo-avaliacoes"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="titulo-avaliacoes" className="font-display font-semibold">
          {totalAvaliacoes > 0
            ? `Avaliações (${totalAvaliacoes})`
            : "Avaliações"}
        </h2>
        {mostrarAmostra && avaliacoes.length > 0 ? (
          <p className="text-xs text-muted-foreground">
            Mostrando as {avaliacoes.length} avaliações mais recentes de clientes.
          </p>
        ) : null}
      </div>

      {erroCarregamento ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Não foi possível carregar os comentários recentes. O agendamento segue disponível normalmente.
        </p>
      ) : avaliacoes.length ? (
        <div className="mt-4 grid gap-5">
          {avaliacoes.map((avaliacao) => (
            <article key={avaliacao.id}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">
                  {avaliacao.nomeAutor}
                </h3>
                <span
                  className="flex items-center gap-1 text-sm"
                  aria-label={`${avaliacao.nota} de 5 estrelas`}
                >
                  <StarIcon
                    className="size-3.5 fill-current text-primary"
                    aria-hidden="true"
                  />
                  {avaliacao.nota}
                </span>
              </div>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {avaliacao.comentario}
              </p>
              <div className="mt-1 flex justify-end">
                <DenunciarAvaliacao
                  avaliacaoId={avaliacao.id}
                  turnstileSiteKey={turnstileSiteKey}
                />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Ainda não há avaliações publicadas.
        </p>
      )}
    </section>
  );
}

export function ResumoPerfilPublico({
  perfil,
  avaliacoes,
  turnstileSiteKey,
  erroCarregamentoAvaliacoes = false,
}: ResumoPerfilPublicoProps) {
  const mediaNotas =
    perfil.quantidadeAvaliacoes > 0 && perfil.mediaAvaliacoes !== null
      ? perfil.mediaAvaliacoes.toFixed(1)
      : null;

  return (
    <aside className="min-w-0 rounded-xl border bg-card p-4 sm:p-5 lg:sticky lg:top-24 lg:self-start">
      <div className="flex items-center gap-4">
        <Avatar
          className="size-20"
          aria-label={`Foto de ${perfil.nomePublico}`}
        >
          {perfil.fotoUrl ? (
            <AvatarImage src={perfil.fotoUrl} alt="" className="object-cover" />
          ) : null}
          <AvatarFallback className="text-lg">
            {iniciais(perfil.nomePublico)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <Badge variant="secondary">
            {obterRotuloCategoriaProfissional(perfil.categoria)}
          </Badge>
          <h1 className="mt-2 break-words font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {perfil.nomePublico}
          </h1>
          {mediaNotas ? (
            <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground font-medium">
              <StarIcon
                className="size-3.5 fill-current text-primary"
                aria-hidden="true"
              />
              <span className="font-semibold text-foreground">{mediaNotas}</span>
              <span>
                ({perfil.quantidadeAvaliacoes}{" "}
                {perfil.quantidadeAvaliacoes === 1 ? "avaliação" : "avaliações"})
              </span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-6 grid gap-3 text-sm">
        <p className="flex items-start gap-2">
          <MapPinIcon
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span>
            {formatarEnderecoPublico(
              perfil.enderecoCompleto,
              perfil.cidade,
              perfil.estado,
            )}
          </span>
        </p>
        {perfil.instagram ? (
          <p className="flex items-center gap-2">
            <AtSignIcon
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span>{perfil.instagram}</span>
          </p>
        ) : null}
      </div>

      {perfil.urlAtendimentoWhatsapp ? (
        <div className="mt-5 hidden lg:block">
          <Button
            asChild
            size="lg"
            className="min-h-11 w-full font-semibold bg-[#25D366] text-white hover:bg-[#1EBE5D] shadow-sm transition-colors border-0"
          >
            <a
              href={perfil.urlAtendimentoWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2"
            >
              <MessageCircleIcon className="size-5" aria-hidden="true" />
              Agendar pelo WhatsApp
            </a>
          </Button>
        </div>
      ) : null}

      <div className="mt-5 grid gap-2.5 lg:hidden">
        <Button asChild size="lg" className="min-h-11 w-full font-semibold">
          <a href="#titulo-reserva">
            Agendar online
            <ArrowRightIcon aria-hidden="true" />
          </a>
        </Button>
        {perfil.urlAtendimentoWhatsapp ? (
          <Button
            asChild
            size="lg"
            className="min-h-11 w-full font-semibold bg-[#25D366] text-white hover:bg-[#1EBE5D] shadow-sm transition-colors border-0"
          >
            <a
              href={perfil.urlAtendimentoWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2"
            >
              <MessageCircleIcon className="size-5" aria-hidden="true" />
              Agendar pelo WhatsApp
            </a>
          </Button>
        ) : null}
      </div>

      {perfil.biografia ? (
        <p className="mt-6 whitespace-pre-line text-sm leading-6 text-muted-foreground">
          {perfil.biografia}
        </p>
      ) : null}

      {/* Avaliações completas exibidas na coluna lateral no desktop */}
      <div className="hidden lg:block">
        <SecaoAvaliacoesPublicas
          avaliacoes={avaliacoes}
          turnstileSiteKey={turnstileSiteKey}
          totalAvaliacoes={perfil.quantidadeAvaliacoes}
          erroCarregamento={erroCarregamentoAvaliacoes}
        />
      </div>
    </aside>
  );
}
