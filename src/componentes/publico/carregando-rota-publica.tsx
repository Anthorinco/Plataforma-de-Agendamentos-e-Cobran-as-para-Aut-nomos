import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { Skeleton } from "@/componentes/ui/skeleton";

export function CarregandoRotaPublica() {
  return (
    <div className="min-h-[100dvh]">
      <CabecalhoPublico />
      <main
        id="conteudo-principal"
        className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14"
      >
        <div role="status" aria-live="polite" className="space-y-6">
          <span className="sr-only">Carregando conteúdo…</span>
          <Skeleton className="h-10 w-full max-w-md" aria-hidden="true" />
          <Skeleton className="h-5 w-full max-w-2xl" aria-hidden="true" />
          <div className="grid gap-5 md:grid-cols-2">
            <Skeleton className="h-72" aria-hidden="true" />
            <Skeleton className="h-72" aria-hidden="true" />
          </div>
        </div>
      </main>
    </div>
  );
}
