import type { ReservaDTO } from "@/modulos/agenda/contratos";

export type PublicoReserva = "CLIENTE" | "PROFISSIONAL";

export type ComandoReserva =
  | "COPIAR_COBRANCA"
  | "INFORMAR_PAGAMENTO"
  | "SOLICITAR_CANCELAMENTO"
  | "SOLICITAR_REMARCACAO"
  | "ABRIR_WHATSAPP"
  | "CONFIRMAR"
  | "RECUSAR"
  | "APROVAR_ALTERACAO"
  | "RECUSAR_ALTERACAO"
  | "CONCLUIR"
  | "REGISTRAR_FALTA"
  | "AVALIAR"
  | "NOVA_RESERVA";

export type EstadoComandoReserva = Readonly<{
  visivel: boolean;
  desabilitado: boolean;
  motivo: string | null;
}>;

export type ApresentacaoReserva = Readonly<{
  comandos: Readonly<Record<ComandoReserva, EstadoComandoReserva>>;
}>;

type ObterApresentacaoReservaInput = Readonly<{
  reserva: ReservaDTO;
  publico: PublicoReserva;
  agora: Date;
  somenteLeitura: boolean;
}>;

const estadosWhatsappCliente = new Set<ReservaDTO["estado"]>([
  "AGUARDANDO_CONFIRMACAO",
  "CONFIRMADA",
  "ALTERACAO_SOLICITADA",
  "NAO_COMPARECEU",
]);

const estadosWhatsappProfissional = new Set<ReservaDTO["estado"]>([
  "AGUARDANDO_PAGAMENTO",
  "AGUARDANDO_CONFIRMACAO",
  "CONFIRMADA",
  "ALTERACAO_SOLICITADA",
]);

function comandoOculto(): EstadoComandoReserva {
  return { visivel: false, desabilitado: false, motivo: null };
}

function comandoVisivel(
  desabilitado = false,
  motivo: string | null = null,
): EstadoComandoReserva {
  return { visivel: true, desabilitado, motivo };
}

function comandoDeAlteracao(
  visivel: boolean,
  somenteLeitura: boolean,
): EstadoComandoReserva {
  if (!visivel) return comandoOculto();
  if (somenteLeitura) {
    return comandoVisivel(
      true,
      "A assinatura está em modo somente leitura.",
    );
  }
  return comandoVisivel();
}

export function obterApresentacaoReserva({
  reserva,
  publico,
  agora,
  somenteLeitura,
}: ObterApresentacaoReservaInput): ApresentacaoReserva {
  const cliente = publico === "CLIENTE";
  const profissional = publico === "PROFISSIONAL";
  const permissoes = reserva.permissoes;
  const atendimentoIniciado = agora.getTime() >= new Date(reserva.inicio).getTime();
  const pagamentoExpirado =
    Boolean(reserva.expiraEm) &&
    agora.getTime() >= new Date(reserva.expiraEm as string).getTime();
  const resultadoBloqueado = somenteLeitura
    ? "A assinatura está em modo somente leitura."
    : !atendimentoIniciado
      ? "Disponível após o início do atendimento."
      : null;

  return {
    comandos: {
      COPIAR_COBRANCA:
        cliente &&
        reserva.estado === "AGUARDANDO_PAGAMENTO" &&
        Boolean(reserva.instrucoesCobrancaExterna)
          ? comandoVisivel()
          : comandoOculto(),
      INFORMAR_PAGAMENTO: permissoes.podeInformarPagamento
        ? pagamentoExpirado
          ? comandoVisivel(true, "O prazo terminou. Atualizando a reserva…")
          : comandoDeAlteracao(true, somenteLeitura)
        : comandoOculto(),
      SOLICITAR_CANCELAMENTO: comandoDeAlteracao(
        permissoes.podeSolicitarCancelamento,
        somenteLeitura,
      ),
      SOLICITAR_REMARCACAO: comandoDeAlteracao(
        permissoes.podeSolicitarRemarcacao,
        somenteLeitura,
      ),
      ABRIR_WHATSAPP:
        (cliente && estadosWhatsappCliente.has(reserva.estado)) ||
        (profissional && estadosWhatsappProfissional.has(reserva.estado))
          ? comandoVisivel()
          : comandoOculto(),
      CONFIRMAR: comandoDeAlteracao(
        permissoes.podeConfirmar,
        somenteLeitura,
      ),
      RECUSAR: comandoDeAlteracao(
        permissoes.podeRecusar,
        somenteLeitura,
      ),
      APROVAR_ALTERACAO: comandoDeAlteracao(
        permissoes.podeDecidirAlteracao,
        somenteLeitura,
      ),
      RECUSAR_ALTERACAO: comandoDeAlteracao(
        permissoes.podeDecidirAlteracao,
        somenteLeitura,
      ),
      CONCLUIR: permissoes.podeConcluir
        ? comandoVisivel(Boolean(resultadoBloqueado), resultadoBloqueado)
        : comandoOculto(),
      REGISTRAR_FALTA: permissoes.podeRegistrarFalta
        ? comandoVisivel(Boolean(resultadoBloqueado), resultadoBloqueado)
        : comandoOculto(),
      AVALIAR: comandoDeAlteracao(permissoes.podeAvaliar, somenteLeitura),
      NOVA_RESERVA:
        cliente && ["RECUSADA", "CANCELADA", "EXPIRADA"].includes(reserva.estado)
          ? comandoVisivel()
          : comandoOculto(),
    },
  };
}
