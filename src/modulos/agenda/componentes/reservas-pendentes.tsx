"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ListaReservasPendentes } from "@/modulos/agenda/componentes/lista-reservas-pendentes";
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
      <ListaReservasPendentes
        reservas={reservas}
        fusoHorario={fusoHorario}
        somenteLeitura={somenteLeitura}
        pendente={pendente}
        aoSelecionar={(reserva, tipo) => setAcaoSelecionada({ reserva, tipo })}
      />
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
