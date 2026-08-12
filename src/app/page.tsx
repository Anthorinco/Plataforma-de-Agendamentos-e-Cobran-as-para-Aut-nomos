const itensPreparados = [
  "Next.js, React e TypeScript",
  "Tailwind CSS e base do shadcn/ui",
  "Prisma preparado para PostgreSQL",
  "Vitest e Playwright",
];

export default function PaginaInicial() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-8 px-6 py-12 sm:px-8">
      <header className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground">
          SaaS Agendamentos
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Estrutura inicial pronta para evoluir.
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Esta página confirma apenas que a fundação técnica está funcionando.
          Nenhuma feature do produto foi implementada ainda.
        </p>
      </header>

      <section aria-labelledby="estrutura-preparada" className="border-t pt-6">
        <h2 id="estrutura-preparada" className="text-sm font-medium">
          Fundação preparada
        </h2>
        <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          {itensPreparados.map((item) => (
            <li key={item} className="border-l pl-3">
              {item}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
