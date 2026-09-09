import { Skeleton } from "@/componentes/ui/skeleton";

export default function CarregandoPainel() {
  return (
    <div className="space-y-6" role="status" aria-live="polite">
      <span className="sr-only">Carregando painel…</span>
      <div className="grid gap-3">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="rounded-lg border p-5">
        <Skeleton className="mb-5 h-6 w-3/4" />
        {[1, 2].map((item) => (
          <div
            key={item}
            className="flex flex-wrap items-center justify-between gap-4 border-t py-4"
          >
            <div className="grid gap-2">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-4 w-36" />
            </div>
            <Skeleton className="h-11 w-44" />
          </div>
        ))}
      </div>
      <div className="rounded-lg border p-5">
        <Skeleton className="mb-5 h-5 w-48" />
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="mt-3 h-14 w-full" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-24" />
        ))}
      </div>
    </div>
  );
}
