import { AlertCircleIcon, InboxIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { ErroActionDTO } from "@/compartilhado/contratos-action";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Button } from "@/componentes/ui/button";

type EstadoVazioProps = Readonly<{
  titulo: string;
  descricao: string;
  acao?: ReactNode;
}>;

export function EstadoVazio({ titulo, descricao, acao }: EstadoVazioProps) {
  return (
    <div className="grid min-h-56 place-items-center border border-dashed bg-muted/20 p-6 text-center sm:p-8">
      <div className="max-w-sm">
        <InboxIcon className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
        <h2 className="mt-4 font-display text-lg font-semibold">{titulo}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{descricao}</p>
        {acao ? <div className="mt-5">{acao}</div> : null}
      </div>
    </div>
  );
}

type ErroConteudoProps = Readonly<{
  erro: ErroActionDTO;
  tentarNovamente?: () => void;
}>;

export function ErroConteudo({ erro, tentarNovamente }: ErroConteudoProps) {
  return (
    <Alert variant="destructive" className="my-2">
      <AlertCircleIcon aria-hidden="true" className="size-5" />
      <AlertTitle className="font-bold">Ops! Ocorreu um problema</AlertTitle>
      <AlertDescription className="mt-2 space-y-2">
        <p className="text-sm">{erro.mensagem}</p>
        <p className="text-xs opacity-90">
          💡 O que fazer: Recarregue a página ou confira suas informações antes de tentar novamente.
        </p>
        {tentarNovamente ? (
          <div className="pt-2">
            <Button type="button" size="sm" variant="outline" onClick={tentarNovamente}>
              Tentar novamente
            </Button>
          </div>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
