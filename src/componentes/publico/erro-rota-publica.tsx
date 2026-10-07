"use client";

import { AlertCircleIcon } from "lucide-react";
import { useEffect } from "react";

import { RodapePublico } from "@/componentes/publico/rodape-publico";
import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Button } from "@/componentes/ui/button";

type ErroRotaPublicaProps = Readonly<{
  error: Error & { digest?: string };
  retry: () => void;
}>;

export function ErroRotaPublica({ error, retry }: ErroRotaPublicaProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-[100dvh]">
      <CabecalhoPublico />
      <main
        id="conteudo-principal"
        className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8"
      >
        <Alert variant="destructive">
          <AlertCircleIcon aria-hidden="true" />
          <AlertTitle>Não foi possível abrir esta página</AlertTitle>
          <AlertDescription className="space-y-4">
            <p>
              O problema pode ser temporário. Tente carregar o conteúdo
              novamente.
            </p>
            <Button type="button" variant="outline" onClick={retry}>
              Tentar novamente
            </Button>
          </AlertDescription>
        </Alert>
      </main>
      <RodapePublico />
    </div>
  );
}
