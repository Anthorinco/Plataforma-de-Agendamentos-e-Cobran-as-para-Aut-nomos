import { AlertCircleIcon, InboxIcon } from "lucide-react";
import Link from "next/link";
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
    <div className="grid min-h-56 place-items-center rounded-lg border bg-muted/20 p-6 text-center sm:p-8">
      <div className="max-w-sm">
        <InboxIcon
          className="mx-auto size-6 text-muted-foreground"
          aria-hidden="true"
        />
        <h2 className="mt-4 font-display text-lg font-semibold">{titulo}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {descricao}
        </p>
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
  const bloqueado = erro.codigo === "ASSINATURA_INATIVA";
  const autenticacao = erro.codigo === "NAO_AUTENTICADO";
  return (
    <Alert variant={bloqueado ? "warning" : "destructive"} className="my-2">
      <AlertCircleIcon aria-hidden="true" className="size-5" />
      <AlertTitle className="font-bold">
        {bloqueado
          ? "Seu painel está em modo somente leitura"
          : autenticacao
            ? "Entre para continuar"
            : "Não foi possível concluir a operação"}
      </AlertTitle>
      <AlertDescription className="mt-2 space-y-2">
        <p className="text-sm">{erro.mensagem}</p>
        {bloqueado || autenticacao ? (
          <Button asChild variant="outline" size="sm">
            <Link href={bloqueado ? "/painel/assinatura" : "/entrar"}>
              {bloqueado ? "Ver meu plano" : "Entrar"}
            </Link>
          </Button>
        ) : null}
        {tentarNovamente ? (
          <div className="pt-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={tentarNovamente}
            >
              Tentar novamente
            </Button>
          </div>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
