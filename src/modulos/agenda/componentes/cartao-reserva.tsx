import {
  CheckIcon,
  EllipsisVerticalIcon,
  MessageCircleIcon,
  UserXIcon,
  XIcon,
} from "lucide-react";

import {
  formatarDataHora,
  formatarDinheiro,
  formatarHora,
} from "@/compartilhado/formatacao";
import { Button } from "@/componentes/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/componentes/ui/dropdown-menu";
import { obterApresentacaoReserva } from "@/modulos/agenda/apresentacao-reserva";
import type { AcaoReservaSelecionada } from "@/modulos/agenda/componentes/dialog-acao-reserva";
import {
  BadgeEstadoReserva,
  configuracaoEstadoReserva,
} from "@/modulos/agenda/componentes/estado-reserva";
import type { ReservaDTO } from "@/modulos/agenda/contratos";

type CartaoReservaProps = Readonly<{
  reserva: ReservaDTO;
  fusoHorario: string;
  agora: Date;
  compacto?: boolean;
  aoAgir: (acao: AcaoReservaSelecionada) => void;
  aoWhatsapp: (reserva: ReservaDTO) => void;
  somenteLeitura: boolean;
}>;

export function CartaoReserva({
  reserva,
  fusoHorario,
  agora,
  compacto = false,
  aoAgir,
  aoWhatsapp,
  somenteLeitura,
}: CartaoReservaProps) {
  const { comandos } = obterApresentacaoReserva({
    reserva,
    publico: "PROFISSIONAL",
    agora,
    somenteLeitura,
  });
  const whatsappEhPrincipal =
    comandos.ABRIR_WHATSAPP.visivel &&
    !comandos.CONFIRMAR.visivel &&
    !comandos.APROVAR_ALTERACAO.visivel &&
    !comandos.CONCLUIR.visivel;
  const temMenuCompacto =
    comandos.RECUSAR.visivel ||
    comandos.RECUSAR_ALTERACAO.visivel ||
    comandos.REGISTRAR_FALTA.visivel ||
    (comandos.ABRIR_WHATSAPP.visivel && !whatsappEhPrincipal);
  const motivosBloqueio = Array.from(
    new Set(
      Object.values(comandos)
        .filter((comando) => comando.visivel && comando.desabilitado)
        .map((comando) => comando.motivo)
        .filter((motivo): motivo is string => Boolean(motivo)),
    ),
  );

  return (
    <article
      className={`min-w-0 rounded-lg border-y border-r border-l-2 bg-card ${configuracaoEstadoReserva[reserva.estado].borda} ${compacto ? "p-3" : "p-4"}`}
    >
      <p className="text-xs font-semibold text-muted-foreground">
        {formatarHora(reserva.inicio, fusoHorario)}
      </p>
      <h3 className="mt-1 line-clamp-2 break-words font-semibold">{reserva.cliente.nome}</h3>
      {reserva.membroEquipe ? <p className="mt-1 break-words text-xs font-medium">Profissional: {reserva.membroEquipe.nome}</p> : null}
      <p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">
        {reserva.servicos.map((item) => item.nome).join(", ")}
      </p>
      <div className="mt-2">
        <BadgeEstadoReserva estado={reserva.estado} />
      </div>

      {reserva.estado === "ALTERACAO_SOLICITADA" &&
      reserva.solicitacaoAlteracao ? (
        <dl className="mt-3 grid gap-1 rounded-md border border-attention/30 bg-attention-muted p-3 text-xs">
          <div>
            <dt className="font-semibold">Pedido</dt>
            <dd>
              {reserva.solicitacaoAlteracao.tipo === "REMARCACAO"
                ? "Remarcação"
                : "Cancelamento"}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Motivo</dt>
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
                  fusoHorario,
                )}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {compacto &&
      (comandos.CONFIRMAR.visivel ||
        comandos.APROVAR_ALTERACAO.visivel ||
        comandos.CONCLUIR.visivel ||
        whatsappEhPrincipal) ? (
        <div className="mt-3 flex items-stretch gap-2 border-t pt-3">
          {comandos.CONFIRMAR.visivel ? (
            <Button
              size="sm"
              className="min-h-11 flex-1 xl:min-h-8"
              disabled={comandos.CONFIRMAR.desabilitado}
              title={comandos.CONFIRMAR.motivo ?? undefined}
              onClick={() => aoAgir({ reserva, tipo: "CONFIRMAR" })}
            >
              <CheckIcon aria-hidden="true" />
              Confirmar
            </Button>
          ) : comandos.APROVAR_ALTERACAO.visivel ? (
            <Button
              size="sm"
              className="min-h-11 flex-1 xl:min-h-8"
              disabled={comandos.APROVAR_ALTERACAO.desabilitado}
              title={comandos.APROVAR_ALTERACAO.motivo ?? undefined}
              onClick={() => aoAgir({ reserva, tipo: "APROVAR_ALTERACAO" })}
            >
              Aprovar alteração
            </Button>
          ) : comandos.CONCLUIR.visivel ? (
            <Button
              size="sm"
              className="min-h-11 flex-1 xl:min-h-8"
              disabled={comandos.CONCLUIR.desabilitado}
              title={comandos.CONCLUIR.motivo ?? undefined}
              onClick={() => aoAgir({ reserva, tipo: "CONCLUIDA" })}
            >
              <CheckIcon aria-hidden="true" />
              Concluir
            </Button>
          ) : whatsappEhPrincipal ? (
            <Button
              size="sm"
              variant="outline"
              className="min-h-11 flex-1 xl:min-h-8"
              onClick={() => aoWhatsapp(reserva)}
            >
              <MessageCircleIcon aria-hidden="true" />
              WhatsApp
            </Button>
          ) : null}

          {temMenuCompacto ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="min-h-11 min-w-11 xl:min-h-8 xl:min-w-8"
                  aria-label="Mais ações da reserva"
                >
                  <EllipsisVerticalIcon aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {comandos.ABRIR_WHATSAPP.visivel && !whatsappEhPrincipal ? (
                  <DropdownMenuItem onSelect={() => aoWhatsapp(reserva)}>
                    <MessageCircleIcon aria-hidden="true" />
                    Abrir WhatsApp
                  </DropdownMenuItem>
                ) : null}
                {comandos.RECUSAR.visivel ? (
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={comandos.RECUSAR.desabilitado}
                    title={comandos.RECUSAR.motivo ?? undefined}
                    onSelect={() => aoAgir({ reserva, tipo: "RECUSAR" })}
                  >
                    <XIcon aria-hidden="true" />
                    Recusar reserva
                  </DropdownMenuItem>
                ) : null}
                {comandos.RECUSAR_ALTERACAO.visivel ? (
                  <DropdownMenuItem
                    disabled={comandos.RECUSAR_ALTERACAO.desabilitado}
                    title={comandos.RECUSAR_ALTERACAO.motivo ?? undefined}
                    onSelect={() =>
                      aoAgir({ reserva, tipo: "RECUSAR_ALTERACAO" })
                    }
                  >
                    <XIcon aria-hidden="true" />
                    Recusar alteração
                  </DropdownMenuItem>
                ) : null}
                {comandos.REGISTRAR_FALTA.visivel ? (
                  <DropdownMenuItem
                    disabled={comandos.REGISTRAR_FALTA.desabilitado}
                    title={comandos.REGISTRAR_FALTA.motivo ?? undefined}
                    onSelect={() => aoAgir({ reserva, tipo: "NAO_COMPARECEU" })}
                  >
                    <UserXIcon aria-hidden="true" />
                    Registrar falta
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      ) : null}

      {!compacto ? (
        <>
          <p className="mt-3 text-sm text-muted-foreground">
            {formatarDataHora(reserva.inicio, fusoHorario)} ·{" "}
            {formatarDinheiro(reserva.precoTotalCentavos)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {comandos.ABRIR_WHATSAPP.visivel ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => aoWhatsapp(reserva)}
              >
                <MessageCircleIcon
                  className="text-success"
                  aria-hidden="true"
                />
                WhatsApp
              </Button>
            ) : null}
            {comandos.CONFIRMAR.visivel ? (
              <Button
                size="sm"
                disabled={comandos.CONFIRMAR.desabilitado}
                title={comandos.CONFIRMAR.motivo ?? undefined}
                onClick={() => aoAgir({ reserva, tipo: "CONFIRMAR" })}
              >
                <CheckIcon aria-hidden="true" />
                Confirmar reserva
              </Button>
            ) : null}
            {comandos.RECUSAR.visivel ? (
              <Button
                size="sm"
                variant="outline"
                className="text-destructive hover:text-destructive"
                disabled={comandos.RECUSAR.desabilitado}
                title={comandos.RECUSAR.motivo ?? undefined}
                onClick={() => aoAgir({ reserva, tipo: "RECUSAR" })}
              >
                <XIcon aria-hidden="true" />
                Recusar
              </Button>
            ) : null}
            {comandos.APROVAR_ALTERACAO.visivel ? (
              <Button
                size="sm"
                disabled={comandos.APROVAR_ALTERACAO.desabilitado}
                title={comandos.APROVAR_ALTERACAO.motivo ?? undefined}
                onClick={() => aoAgir({ reserva, tipo: "APROVAR_ALTERACAO" })}
              >
                Aprovar alteração
              </Button>
            ) : null}
            {comandos.RECUSAR_ALTERACAO.visivel ? (
              <Button
                size="sm"
                variant="outline"
                disabled={comandos.RECUSAR_ALTERACAO.desabilitado}
                title={comandos.RECUSAR_ALTERACAO.motivo ?? undefined}
                onClick={() => aoAgir({ reserva, tipo: "RECUSAR_ALTERACAO" })}
              >
                Recusar alteração
              </Button>
            ) : null}
            {comandos.CONCLUIR.visivel ? (
              <Button
                size="sm"
                disabled={comandos.CONCLUIR.desabilitado}
                title={comandos.CONCLUIR.motivo ?? undefined}
                onClick={() => aoAgir({ reserva, tipo: "CONCLUIDA" })}
              >
                <CheckIcon aria-hidden="true" />
                Concluir
              </Button>
            ) : null}
            {comandos.REGISTRAR_FALTA.visivel ? (
              <Button
                size="sm"
                variant="outline"
                disabled={comandos.REGISTRAR_FALTA.desabilitado}
                title={comandos.REGISTRAR_FALTA.motivo ?? undefined}
                onClick={() => aoAgir({ reserva, tipo: "NAO_COMPARECEU" })}
              >
                <UserXIcon aria-hidden="true" />
                Registrar falta
              </Button>
            ) : null}
          </div>
        </>
      ) : null}

      {motivosBloqueio.length ? (
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {motivosBloqueio.map((motivo) => (
            <li key={motivo}>{motivo}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
