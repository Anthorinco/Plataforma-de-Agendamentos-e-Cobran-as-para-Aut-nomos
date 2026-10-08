import { AlertTriangleIcon, CheckIcon, XIcon } from "lucide-react";

import { formatarDataHora, formatarDinheiro } from "@/compartilhado/formatacao";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/componentes/ui/card";
import type { DecisaoReserva, ReservaDTO } from "@/modulos/agenda/contratos";

export type ReservaPendenteVisual = Readonly<{
  id: ReservaDTO["id"];
  inicio: ReservaDTO["inicio"];
  precoTotalCentavos: ReservaDTO["precoTotalCentavos"];
  cliente: Pick<ReservaDTO["cliente"], "nome">;
  servicos: readonly Pick<ReservaDTO["servicos"][number], "nome">[];
  membroEquipe?: ReservaDTO["membroEquipe"];
  permissoes: Pick<ReservaDTO["permissoes"], "podeConfirmar" | "podeRecusar">;
}>;

type ListaReservasPendentesProps<T extends ReservaPendenteVisual> = Readonly<{
  reservas: readonly T[];
  fusoHorario: string;
  somenteLeitura: boolean;
  pendente?: boolean;
  tituloId?: string;
  aoSelecionar?: (reserva: T, tipo: DecisaoReserva) => void;
}>;

// Apresentação compartilhada; decisões e persistência continuam no componente cliente.
export function ListaReservasPendentes<T extends ReservaPendenteVisual>({
  reservas,
  fusoHorario,
  somenteLeitura,
  pendente = false,
  tituloId = "reservas-pendentes-titulo",
  aoSelecionar,
}: ListaReservasPendentesProps<T>) {
  if (reservas.length === 0) return null;

  return (
    <Card
      role="region"
      aria-labelledby={tituloId}
      className="mb-6 gap-0 overflow-hidden border-l-4 border-l-attention py-0 shadow-none"
    >
      <CardHeader className="bg-attention-muted px-4 py-4 sm:px-6">
        <h2
          id={tituloId}
          className="flex items-start gap-2 font-display text-base font-semibold"
        >
          <AlertTriangleIcon
            className="size-5 shrink-0 text-attention"
            aria-hidden="true"
          />
          <span>{`Reservas aguardando sua confirmação (${reservas.length})`}</span>
        </h2>
        <CardDescription>
          Pendências de todas as datas futuras, da mais próxima à mais distante.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <ul className="divide-y border-t">
          {reservas.map((reserva) => (
            <li
              key={reserva.id}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0 space-y-1">
                <h3 className="break-words font-semibold">{reserva.cliente.nome}</h3>
                {reserva.membroEquipe ? <p className="mt-1 break-words text-sm text-muted-foreground">Profissional: {reserva.membroEquipe.nome}</p> : null}
                <p className="text-sm font-medium">
                  <time dateTime={reserva.inicio}>
                    {formatarDataHora(reserva.inicio, fusoHorario)}
                  </time>
                </p>
                <p className="break-words text-sm text-muted-foreground">
                  {reserva.servicos.map((servico) => servico.nome).join(", ")}
                  {" · "}
                  {formatarDinheiro(reserva.precoTotalCentavos)}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button
                  type="button"
                  className="min-h-11 flex-1 sm:flex-none"
                  disabled={pendente || somenteLeitura || !reserva.permissoes.podeConfirmar}
                  onClick={aoSelecionar ? () => aoSelecionar(reserva, "CONFIRMAR") : undefined}
                >
                  <CheckIcon aria-hidden="true" />
                  Confirmar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 flex-1 text-destructive hover:text-destructive sm:flex-none"
                  disabled={pendente || somenteLeitura || !reserva.permissoes.podeRecusar}
                  onClick={aoSelecionar ? () => aoSelecionar(reserva, "RECUSAR") : undefined}
                >
                  <XIcon aria-hidden="true" />
                  Recusar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
