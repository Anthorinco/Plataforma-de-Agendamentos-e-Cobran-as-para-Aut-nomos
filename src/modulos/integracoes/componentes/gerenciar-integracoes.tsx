import { CalendarIcon, InfoIcon, MessageSquareIcon } from "lucide-react";
import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";

type GerenciarIntegracoesProps = Readonly<{
  telefoneProfissional: string;
  nomeProfissional: string;
}>;

export function GerenciarIntegracoes({
  telefoneProfissional,
  nomeProfissional,
}: GerenciarIntegracoesProps) {
  const telefoneInformado = telefoneProfissional.trim().length > 0;

  return (
    <div className="grid gap-6">
      <Alert>
        <InfoIcon aria-hidden="true" />
        <AlertTitle>Configurações opcionais</AlertTitle>
        <AlertDescription>
          O perfil e a página de reservas funcionam sem conectar serviços
          externos. Esta área mostra apenas o que está disponível no MVP atual.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-4">
          <div className="grid min-w-0 gap-1">
            <div className="flex items-center gap-2">
              <MessageSquareIcon
                className="size-5 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <CardTitle className="text-xl">Contato pelo WhatsApp</CardTitle>
            </div>
            <CardDescription>
              A agendaJá usa o número do perfil para abrir uma conversa direta
              entre profissional e cliente. Não há bot automático neste MVP.
            </CardDescription>
          </div>
          <Badge variant="outline" className="shrink-0">
            {telefoneInformado ? "Informado no perfil" : "Não informado"}
          </Badge>
        </CardHeader>
        <CardContent className="grid gap-4">
          <dl className="rounded-lg border bg-muted/20 p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Número de {nomeProfissional}
            </dt>
            <dd className="mt-1 break-words font-display text-lg font-bold">
              {telefoneInformado ? telefoneProfissional : "Nenhum número cadastrado"}
            </dd>
          </dl>
          <div>
            <Button asChild variant="outline">
              <Link href="/painel/perfil">Revisar número no perfil</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarIcon className="size-5 text-primary" aria-hidden="true" />
            <CardTitle className="text-xl">Google Agenda</CardTitle>
          </div>
          <CardDescription>
            Integração opcional planejada para uma etapa futura. Ela ainda não
            está disponível nem é necessária para usar a agendaJá.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
