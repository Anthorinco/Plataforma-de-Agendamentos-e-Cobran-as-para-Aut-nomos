import { Skeleton } from "@/componentes/ui/skeleton";

export default function CarregandoPainel() {
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <span className="sr-only">Carregando painel…</span>
      <Skeleton className="h-20 w-full" aria-hidden="true" />
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-32" aria-hidden="true" />
        ))}
      </div>
      <Skeleton className="h-72" aria-hidden="true" />
    </div>
  );
}
