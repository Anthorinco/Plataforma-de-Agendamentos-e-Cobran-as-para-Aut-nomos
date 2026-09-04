import { AtSignIcon, MapPinIcon, MessageCircleIcon, StarIcon } from "lucide-react";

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

export function ResumoPerfilPublico({ perfil, avaliacoes, turnstileSiteKey }: ResumoPerfilPublicoProps) {
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="flex items-center gap-4">
        <Avatar className="size-20" aria-label={`Foto de ${perfil.nomePublico}`}>
          {perfil.fotoUrl ? <AvatarImage src={perfil.fotoUrl} alt="" className="object-cover" /> : null}
          <AvatarFallback className="text-lg">{iniciais(perfil.nomePublico)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <Badge variant="secondary">
            {obterRotuloCategoriaProfissional(perfil.categoria)}
          </Badge>
          <h1 className="mt-2 truncate font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {perfil.nomePublico}
          </h1>
        </div>
      </div>

      <div className="mt-6 grid gap-3 text-sm">
        <p className="flex items-start gap-2">
          <MapPinIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>{perfil.enderecoCompleto ?? `${perfil.cidade}, ${perfil.estado}`}</span>
        </p>
        {perfil.instagram ? (
          <p className="flex items-center gap-2">
            <AtSignIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>{perfil.instagram}</span>
          </p>
        ) : null}
      </div>

      {perfil.biografia ? (
        <p className="mt-6 whitespace-pre-line text-sm leading-6 text-muted-foreground">
          {perfil.biografia}
        </p>
      ) : null}

      {perfil.urlAtendimentoWhatsapp ? (
        <div className="mt-6 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <Button
            asChild
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium gap-2 shadow-sm"
          >
            <a
              href={perfil.urlAtendimentoWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircleIcon className="size-4" aria-hidden="true" />
              Agendar pelo WhatsApp
            </a>
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">
            Atendimento automático rápido pelo robô do WhatsApp
          </p>
        </div>
      ) : null}

      <section className="mt-8 border-t pt-6" aria-labelledby="titulo-avaliacoes">
        <h2 id="titulo-avaliacoes" className="font-display font-semibold">Avaliações</h2>
        {avaliacoes.length ? (
          <div className="mt-4 grid gap-5">
            {avaliacoes.map((avaliacao) => (
              <article key={avaliacao.id}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">{avaliacao.nomeAutor}</h3>
                  <span className="flex items-center gap-1 text-sm" aria-label={`${avaliacao.nota} de 5 estrelas`}>
                    <StarIcon className="size-3.5 fill-current text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    {avaliacao.nota}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{avaliacao.comentario}</p>
                <div className="mt-1 flex justify-end"><DenunciarAvaliacao avaliacaoId={avaliacao.id} turnstileSiteKey={turnstileSiteKey} /></div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Ainda não há avaliações publicadas.</p>
        )}
      </section>
    </aside>
  );
}
