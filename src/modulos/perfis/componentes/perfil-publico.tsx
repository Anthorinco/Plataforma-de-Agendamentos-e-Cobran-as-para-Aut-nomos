import {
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

type ResumoPerfilPublicoProps = Readonly<{
  perfil: PerfilPublicoDTO;
  avaliacoes: readonly AvaliacaoDTO[];
  turnstileSiteKey: string | null;
}>;

export function ResumoPerfilPublico({
  perfil,
  avaliacoes,
  turnstileSiteKey,
}: ResumoPerfilPublicoProps) {
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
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
        </div>
      </div>

      <div className="mt-6 grid gap-3 text-sm">
        <p className="flex items-start gap-2">
          <MapPinIcon
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span>
            {perfil.enderecoCompleto ?? `${perfil.cidade}, ${perfil.estado}`}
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

      {perfil.biografia ? (
        <p className="mt-6 whitespace-pre-line text-sm leading-6 text-muted-foreground">
          {perfil.biografia}
        </p>
      ) : null}

      <Button asChild className="mt-6 w-full lg:hidden">
        <a href="#titulo-reserva">Agendar online</a>
      </Button>

      {perfil.urlAtendimentoWhatsapp ? (
        <div className="mt-6 border-t pt-5">
          <Button asChild variant="outline" className="w-full gap-2">
            <a
              href={perfil.urlAtendimentoWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircleIcon className="size-4" aria-hidden="true" />
              Usar o WhatsApp
            </a>
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">
            Prefere conversar? Você também pode reservar pelo assistente no
            WhatsApp.
          </p>
        </div>
      ) : null}

      <section
        className="mt-8 border-t pt-6"
        aria-labelledby="titulo-avaliacoes"
      >
        <h2 id="titulo-avaliacoes" className="font-display font-semibold">
          Avaliações
        </h2>
        {avaliacoes.length ? (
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
    </aside>
  );
}
