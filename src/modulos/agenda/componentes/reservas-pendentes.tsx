"use client";

import { AlertTriangleIcon, CheckIcon, XIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formatarDataHora, formatarDinheiro } from "@/compartilhado/formatacao";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/componentes/ui/card";
import { decidirReservaAction } from "@/modulos/agenda/acoes";
import { DialogAcaoReserva } from "@/modulos/agenda/componentes/dialog-acao-reserva";
import type { DecisaoReserva, ReservaDTO } from "@/modulos/agenda/contratos";

type ReservasPendentesProps = Readonly<{
  reservas: readonly ReservaDTO[];
  fusoHorario: string;
  somenteLeitura: boolean;
}>;

export function ReservasPendentes({
  reservas,
  fusoHorario,
  somenteLeitura,
}: ReservasPendentesProps) {
  const [acaoSelecionada, setAcaoSelecionada] = useState<{
    reserva: ReservaDTO;
    tipo: DecisaoReserva;
  } | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  function executarAcao(motivo: string) {
    if (!acaoSelecionada || somenteLeitura || pendente) return;
    const { reserva, tipo } = acaoSelecionada;

    iniciarTransicao(async () => {
      try {
        const resultado = await decidirReservaAction({
          reservaId: reserva.id,
          decisao: tipo,
          motivo: tipo === "RECUSAR" ? motivo || null : null,
        });
        if (!resultado.sucesso) {
          toast.error(resultado.erro.mensagem);
          return;
        }
        setAcaoSelecionada(null);
        toast.success(
          tipo === "CONFIRMAR"
            ? "Agendamento confirmado com sucesso!"
            : "Agendamento recusado com sucesso.",
        );
      } catch {
        toast.error(
          "Não foi possível atualizar o agendamento. Por favor, tente novamente.",
        );
      }
    });
  }

  if (reservas.length === 0) return null;

  return (
    <>
      <Card
        role="region"
        aria-labelledby="reservas-pendentes-titulo"
        className="mb-6 gap-0 overflow-hidden border-l-4 border-l-attention py-0 shadow-none"
      >
        <CardHeader className="bg-attention-muted px-4 py-4 sm:px-6">
          <h2
            id="reservas-pendentes-titulo"
            className="flex items-start gap-2 font-display text-base font-semibold"
          >
            <AlertTriangleIcon
              className="size-5 shrink-0 text-attention"
              aria-hidden="true"
            />
            <span>{`Reservas aguardando sua confirmação (${reservas.length})`}</span>
          </h2>
          <CardDescription>
            Pendências de todas as datas futuras, da mais próxima à mais
            distante.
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
                  <h3 className="break-words font-semibold">
                    {reserva.cliente.nome}
                  </h3>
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
                    disabled={
                      pendente ||
                      somenteLeitura ||
                      !reserva.permissoes.podeConfirmar
                    }
                    onClick={() =>
                      setAcaoSelecionada({ reserva, tipo: "CONFIRMAR" })
                    }
                  >
                    <CheckIcon aria-hidden="true" />
                    Confirmar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 flex-1 text-destructive hover:text-destructive sm:flex-none"
                    disabled={
                      pendente ||
                      somenteLeitura ||
                      !reserva.permissoes.podeRecusar
                    }
                    onClick={() =>
                      setAcaoSelecionada({ reserva, tipo: "RECUSAR" })
                    }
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
      <DialogAcaoReserva
        acao={acaoSelecionada ? { ...acaoSelecionada, fusoHorario } : null}
        pendente={pendente}
        fechar={() => {
          if (!pendente) setAcaoSelecionada(null);
        }}
        concluir={executarAcao}
      />
    </>
  );
}
