import { ArrowLeftIcon, SearchIcon } from "lucide-react";
import Link from "next/link";

import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";

export default function PerfilNaoEncontrado() {
  return (
    <div className="min-h-[100dvh]">
      <CabecalhoPublico />
      <main
        id="conteudo-principal"
        className="mx-auto max-w-2xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <Card className="text-center">
          <CardHeader>
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-muted">
              <SearchIcon className="size-6 text-muted-foreground" aria-hidden="true" />
            </div>
            <CardTitle>
              <h1 className="font-display text-2xl font-semibold">
                Profissional não encontrado
              </h1>
            </CardTitle>
            <CardDescription className="text-base">
              O link que você acessou pode estar desatualizado, digitado incorretamente ou o perfil não está mais ativo.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild>
              <Link href="/profissionais">
                <SearchIcon aria-hidden="true" />
                Explorar profissionais
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">
                <ArrowLeftIcon aria-hidden="true" />
                Página inicial
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
