import { Clock3Icon, LoaderCircleIcon } from "lucide-react";

import { formatarDataHora, formatarDinheiro } from "@/compartilhado/formatacao";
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
  fusoHorario?: string;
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
  const fusoHorario = acao.fusoHorario || reserva.profissional.fusoHorario;
  const pedeMotivo = tipo === "RECUSAR";
  const pedePagamento = tipo === "CONCLUIDA";
  const pagamentoAntecipadoInformado = Boolean(
    reserva.pagamentoInformadoEm || reserva.pagamentoConfirmadoEm,
  );

  const ehCancelamento = reserva.solicitacaoAlteracao?.tipo === "CANCELAMENTO";

  // Textos personalizados e ultra claros para cada ação
  const configuracoes: Record<
    AcaoReserva,
    { titulo: string; descricao: string; botao: string; variante: "default" | "destructive" | "outline" }
  > = {
    CONFIRMAR: {
      titulo: "Confirmar reserva",
      descricao: pagamentoAntecipadoInformado
        ? `Verifique no seu banco se o Pix de ${reserva.cliente.nome} foi recebido. Depois, confirme a reserva. O AgendaJá não verifica esse pagamento automaticamente.`
        : `Confirme que pode atender ${reserva.cliente.nome} neste horário. A agenda será atualizada imediatamente.`,
      botao: "Confirmar reserva",
      variante: "default",
    },
    RECUSAR: {
      titulo: "Recusar agendamento",
      descricao: pagamentoAntecipadoInformado
        ? "Ao recusar, o horário será liberado. Informe o motivo para avisar o cliente. Se você já recebeu o Pix, trate a devolução diretamente com ele; o AgendaJá não faz esse estorno."
        : "Ao recusar, o horário na sua agenda será liberado imediatamente para outros clientes. Informe o motivo para avisarmos o cliente com transparência.",
      botao: "Recusar agendamento",
      variante: "destructive",
    },
    CONCLUIDA: {
      titulo: "Finalizar atendimento",
      descricao: `Marque como concluído se o atendimento de ${reserva.cliente.nome} já foi finalizado.`,
      botao: "Concluir atendimento",
      variante: "default",
    },
    NAO_COMPARECEU: {
      titulo: "Registrar que o cliente faltou",
      descricao: `O cliente ${reserva.cliente.nome} não compareceu ao horário agendado? Isso ficará registrado no seu histórico.`,
      botao: "Confirmar falta",
      variante: "destructive",
    },
    APROVAR_ALTERACAO: {
      titulo: ehCancelamento ? "Aprovar cancelamento" : "Aprovar remarcação",
      descricao: ehCancelamento
        ? `O agendamento de ${reserva.cliente.nome} será cancelado e o horário liberado na sua agenda.`
        : "Confira a comparação de horários abaixo antes de aprovar a mudança.",
      botao: ehCancelamento ? "Aprovar cancelamento" : "Aprovar remarcação",
      variante: ehCancelamento ? "destructive" : "default",
    },
    RECUSAR_ALTERACAO: {
      titulo: ehCancelamento ? "Recusar cancelamento" : "Recusar remarcação",
      descricao: `O agendamento no horário original de ${reserva.cliente.nome} será mantido ativo na sua agenda.`,
      botao: ehCancelamento ? "Manter agendamento" : "Recusar remarcação",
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

        {/* RESUMO COMPACTO DA RESERVA */}
        <div className="rounded-lg border bg-muted/30 p-3.5 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-semibold text-foreground">
              {reserva.cliente.nome}
            </span>
            <span className="font-display font-semibold text-foreground">
              {formatarDinheiro(reserva.precoTotalCentavos)}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {reserva.servicos.map((s) => s.nome).join(" + ")}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Clock3Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <time dateTime={reserva.inicio}>
              {formatarDataHora(reserva.inicio, fusoHorario)}
            </time>
          </div>
        </div>

        {(tipo === "APROVAR_ALTERACAO" || tipo === "RECUSAR_ALTERACAO") &&
        reserva.solicitacaoAlteracao ? (
          <dl className="grid gap-2.5 rounded-lg border border-attention/30 bg-attention-muted p-3.5 text-sm">
            <div className="flex items-center justify-between text-xs text-attention font-semibold uppercase tracking-wider">
              <span>Pedido de {reserva.solicitacaoAlteracao.tipo === "REMARCACAO" ? "Remarcação" : "Cancelamento"}</span>
            </div>
            {reserva.solicitacaoAlteracao.novoInicio ? (
              <div className="grid gap-1 border-t border-attention/20 pt-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Horário atual:</span>
                  <span className="line-through text-muted-foreground">
                    {formatarDataHora(reserva.inicio, fusoHorario)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-foreground">
                  <span>Novo horário solicitado:</span>
                  <span className="text-primary font-bold">
                    {formatarDataHora(
                      reserva.solicitacaoAlteracao.novoInicio,
                      fusoHorario,
                    )}
                  </span>
                </div>
              </div>
            ) : (
              <div className="border-t border-attention/20 pt-2 text-xs text-muted-foreground">
                <p>
                  O cliente solicitou o cancelamento desta reserva. Ao aprovar, o horário atual será desmarcado e liberado na sua agenda.
                </p>
              </div>
            )}
            {reserva.solicitacaoAlteracao.motivo ? (
              <div className="border-t border-attention/20 pt-2">
                <dt className="text-xs font-medium text-muted-foreground">Motivo informado pelo cliente:</dt>
                <dd className="mt-1 text-xs text-foreground whitespace-pre-wrap">
                  {reserva.solicitacaoAlteracao.motivo}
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
                    ? "Ex.: Tive um imprevisto e não poderei atender…"
                    : "Ex.: O horário solicitado não está disponível…"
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
              {pendente ? <LoaderCircleIcon className="mr-2 animate-spin" aria-hidden="true" /> : null}
              {config.botao}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
