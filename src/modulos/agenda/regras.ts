import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import type {
  DecisaoReserva,
  EstadoReserva,
  PermissoesReservaDTO,
} from "@/modulos/agenda/contratos";

export function decidirEstadoReserva(
  estadoAtual: EstadoReserva,
  decisao: DecisaoReserva,
): EstadoReserva {
  if (estadoAtual !== "AGUARDANDO_CONFIRMACAO") {
    throw new ErroAplicacao(
      "ESTADO_INVALIDO",
      "Essa transição de estado não é permitida.",
    );
  }

  return decisao === "CONFIRMAR" ? "CONFIRMADA" : "RECUSADA";
}

export function calcularPermissoesReserva(
  estado: EstadoReserva,
  audiencia: "CLIENTE" | "PROFISSIONAL",
): PermissoesReservaDTO {
  const cliente = audiencia === "CLIENTE";
  const profissional = audiencia === "PROFISSIONAL";

  return {
    podeInformarPagamento: cliente && estado === "AGUARDANDO_PAGAMENTO",
    podeConfirmar: profissional && estado === "AGUARDANDO_CONFIRMACAO",
    podeRecusar: profissional && estado === "AGUARDANDO_CONFIRMACAO",
    podeSolicitarCancelamento:
      cliente &&
      [
        "AGUARDANDO_PAGAMENTO",
        "AGUARDANDO_CONFIRMACAO",
        "CONFIRMADA",
      ].includes(estado),
    podeSolicitarRemarcacao: cliente && estado === "CONFIRMADA",
    podeDecidirAlteracao: profissional && estado === "ALTERACAO_SOLICITADA",
    podeConcluir: profissional && estado === "CONFIRMADA",
    podeRegistrarFalta: profissional && estado === "CONFIRMADA",
    podeAvaliar: cliente && estado === "CONCLUIDA",
  };
}
