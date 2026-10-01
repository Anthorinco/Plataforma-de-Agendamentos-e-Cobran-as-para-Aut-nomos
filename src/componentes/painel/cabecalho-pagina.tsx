import type { ReactNode } from "react";

export function CabecalhoPagina({ titulo, descricao, acao, nivelTitulo: Titulo = "h1" }: Readonly<{ titulo: string; descricao: string; acao?: ReactNode; nivelTitulo?: "h1" | "h2" | "h3" }>) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <Titulo className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{titulo}</Titulo>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground sm:text-base">{descricao}</p>
      </div>
      {acao}
    </div>
  );
}
