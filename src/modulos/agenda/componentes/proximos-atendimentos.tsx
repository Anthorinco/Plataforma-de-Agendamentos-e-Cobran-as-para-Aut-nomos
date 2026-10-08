import { ArrowRightIcon, CalendarDaysIcon } from "lucide-react";
import Link from "next/link";

import { formatarHora } from "@/compartilhado/formatacao";
import { combinarClasses } from "@/compartilhado/utils";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";
import { BadgeEstadoReserva } from "@/modulos/agenda/componentes/estado-reserva";
import type { ReservaDTO } from "@/modulos/agenda/contratos";

export type AtendimentoVisual = Readonly<{
  id: ReservaDTO["id"];
  inicio: ReservaDTO["inicio"];
  estado: ReservaDTO["estado"];
  cliente: Pick<ReservaDTO["cliente"], "nome">;
  servicos: readonly Pick<ReservaDTO["servicos"][number], "nome">[];
  membroEquipe?: ReservaDTO["membroEquipe"];
}>;

type ProximosAtendimentosProps = Readonly<{
  reservas: readonly AtendimentoVisual[];
  fusoHorario: string;
  perfilSlug?: string;
  mostrarEstadoVazio?: boolean;
  prefetch?: boolean;
  className?: string;
}>;

export function ProximosAtendimentos({
  reservas,
  fusoHorario,
  perfilSlug,
  mostrarEstadoVazio = true,
  prefetch,
  className,
}: ProximosAtendimentosProps) {
  const formatadorDia = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: fusoHorario,
  });

  return (
    <Card className={combinarClasses("gap-0 overflow-hidden py-0", className)}>
      <CardHeader className="border-b px-4 py-4 sm:px-6">
        <CardTitle className="font-display text-lg">Próximos atendimentos</CardTitle>
        <CardDescription>Horário local, serviço e situação de cada reserva.</CardDescription>
      </CardHeader>
      <CardContent className="divide-y px-2 sm:px-4">
        {mostrarEstadoVazio && reservas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Nenhum atendimento agendado para os próximos 7 dias.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/painel/agenda">
                  <CalendarDaysIcon className="size-4" aria-hidden="true" />
                  Consultar agenda completa
                </Link>
              </Button>
              {perfilSlug ? (
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/p/${perfilSlug}`}>
                    Ver link de agendamentos
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
        {reservas.map((reserva) => (
          <Link
            href="/painel/agenda"
            prefetch={prefetch}
            key={reserva.id}
            className="group grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 px-2 py-4 transition-colors hover:bg-muted/50 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-5 sm:px-3"
          >
            <time dateTime={reserva.inicio} className="flex flex-col border-r pr-2 sm:pr-4">
              <span className="font-display text-xl font-semibold tabular-nums leading-none">
                {formatarHora(reserva.inicio, fusoHorario)}
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                {formatadorDia.format(new Date(reserva.inicio))}
              </span>
            </time>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="break-words font-semibold">{reserva.cliente.nome}</p>
                {reserva.membroEquipe ? <p className="mt-1 break-words text-xs text-muted-foreground">Profissional: {reserva.membroEquipe.nome}</p> : null}
                <p className="mt-0.5 break-words text-sm text-muted-foreground">
                  {reserva.servicos.map((item) => item.nome).join(", ")}
                </p>
              </div>
              <span className="flex shrink-0 items-center gap-3">
                <BadgeEstadoReserva estado={reserva.estado} />
                <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
