import { LoaderCircleIcon } from "lucide-react";

import { formatarDataHora } from "@/compartilhado/formatacao";
import { Button } from "@/componentes/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/componentes/ui/dialog";
import { Label } from "@/componentes/ui/label";
import { Textarea } from "@/componentes/ui/textarea";
import type { ReservaDTO } from "@/modulos/agenda/contratos";

export type AcaoReserva =
  | "CONFIRMAR"
  | "RECUSAR"
  | "APROVAR_ALTERACAO"
  | "RECUSAR_ALTERACAO"
  | "CONCLUIDA"
  | "NAO_COMPARECEU";

export type AcaoReservaSelecionada = Readonly<{
  reserva: ReservaDTO;
  tipo: AcaoReserva;
}>;

type DialogAcaoReservaProps = Readonly<{
  acao: AcaoReservaSelecionada | null;
  pendente: boolean;
  fechar: () => void;
  concluir: (motivo: string, pagamento: boolean) => void;
}>;

export function DialogAcaoReserva({
  acao,
  pendente,
  fechar,
  concluir,
}: DialogAcaoReservaProps) {
  if (!acao) return null;

  const { reserva, tipo } = acao;
  const pedeMotivo = tipo === "RECUSAR";
  const pedePagamento = tipo === "CONCLUIDA" || tipo === "NAO_COMPARECEU";
  const pagamentoAntecipadoInformado = Boolean(
    reserva.pagamentoInformadoEm || reserva.pagamentoConfirmadoEm,
  );

  // Textos personalizados e ultra claros para cada ação
  const configuracoes: Record<
    AcaoReserva,
    { titulo: string; descricao: string; botao: string; variante: "default" | "destructive" | "outline" }
  > = {
    CONFIRMAR: {
      titulo: "Confirmar reserva",
      descricao: pagamentoAntecipadoInformado
        ? `Confirme a reserva de ${reserva.cliente.nome} depois de conferir o pagamento informado. A agenda será atualizada imediatamente.`
        : `Confirme que pode atender ${reserva.cliente.nome} neste horário. A agenda será atualizada imediatamente.`,
      botao: "Confirmar reserva",
      variante: "default",
    },
    RECUSAR: {
      titulo: "Recusar Agendamento",
      descricao: `Ao recusar, o horário na sua agenda será liberado imediatamente para outros clientes. Por favor, informe o motivo para avisarmos o cliente com transparência.`,
      botao: "Recusar Agendamento",
      variante: "destructive",
    },
    CONCLUIDA: {
      titulo: "Finalizar Atendimento",
      descricao: `Marque como concluído se o atendimento de ${reserva.cliente.nome} já foi finalizado.`,
      botao: "Concluir Atendimento",
      variante: "default",
    },
    NAO_COMPARECEU: {
      titulo: "Registrar que o Cliente Faltou",
      descricao: `O cliente ${reserva.cliente.nome} não compareceu ao horário agendado? Isso ficará registrado no seu histórico.`,
      botao: "Confirmar Falta",
      variante: "destructive",
    },
    APROVAR_ALTERACAO: {
      titulo: "Aprovar alteração",
      descricao: "Confira o pedido abaixo antes de alterar a reserva.",
      botao: "Aprovar alteração",
      variante: "default",
    },
    RECUSAR_ALTERACAO: {
      titulo: "Recusar Pedido de Mudança",
      descricao: `O agendamento original de ${reserva.cliente.nome} será mantido.`,
      botao: "Recusar Pedido",
      variante: "outline",
    },
  };

  const config = configuracoes[tipo];

  return (
    <Dialog
      open={Boolean(acao)}
      onOpenChange={(aberto) => {
        if (!aberto) fechar();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{config.titulo}</DialogTitle>
          <DialogDescription>{config.descricao}</DialogDescription>
        </DialogHeader>

        {(tipo === "APROVAR_ALTERACAO" || tipo === "RECUSAR_ALTERACAO") &&
        reserva.solicitacaoAlteracao ? (
          <dl className="grid gap-2 rounded-lg border bg-muted/35 p-4 text-sm">
            <div>
              <dt className="font-semibold">Tipo do pedido</dt>
              <dd>
                {reserva.solicitacaoAlteracao.tipo === "REMARCACAO"
                  ? "Remarcação"
                  : "Cancelamento"}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Motivo informado</dt>
              <dd className="whitespace-pre-wrap">
                {reserva.solicitacaoAlteracao.motivo}
              </dd>
            </div>
            {reserva.solicitacaoAlteracao.novoInicio ? (
              <div>
                <dt className="font-semibold">Novo horário solicitado</dt>
                <dd>
                  {formatarDataHora(
                    reserva.solicitacaoAlteracao.novoInicio,
                    reserva.profissional.fusoHorario,
                  )}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        <form
          className="grid gap-4 mt-2"
          onSubmit={(evento) => {
            evento.preventDefault();
            const formulario = new FormData(evento.currentTarget);
            concluir(
              String(formulario.get("motivo") ?? "").trim(),
              formulario.get("pagamento") === "on",
            );
          }}
        >
          {pedeMotivo || tipo === "RECUSAR_ALTERACAO" ? (
            <div className="grid gap-2">
              <Label htmlFor="motivo-acao-reserva">
                Motivo {pedeMotivo ? "(obrigatório para informar o cliente)" : "(opcional)"}
              </Label>
              <Textarea
                id="motivo-acao-reserva"
                name="motivo"
                placeholder={
                  pedeMotivo
                    ? "Ex: Tive um imprevisto médico, Não recebi o comprovante do sinal..."
                    : "Ex: Horário incompatível..."
                }
                required={pedeMotivo}
                maxLength={500}
                rows={3}
              />
            </div>
          ) : null}

          {pedePagamento ? (
            <div className="rounded-lg border bg-muted/40 p-3">
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  name="pagamento"
                  defaultChecked={false}
                  className="size-4 rounded accent-primary"
                />
                Confirmar que algum valor foi recebido durante o atendimento
              </label>
              <p className="mt-1 text-xs text-muted-foreground pl-6">
                Marque somente se você realmente conferiu esse recebimento. A agendaJá não consulta sua conta bancária.
              </p>
            </div>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-0 mt-3">
            <Button type="button" variant="outline" onClick={fechar} disabled={pendente}>
              Cancelar
            </Button>
            <Button type="submit" variant={config.variante} disabled={pendente}>
              {pendente ? <LoaderCircleIcon className="animate-spin mr-2" /> : null}
              {config.botao}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
