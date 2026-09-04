import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import type {
  DecisaoReserva,
  EstadoReserva,
  PermissoesReservaDTO,
} from "@/modulos/agenda/contratos";

export type IntervaloDoDia = Readonly<{
  inicioMinutos: number;
  fimMinutos: number;
}>;

export function obterPartesNoFuso(data: Date, fusoHorario: string) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: fusoHorario,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value);

  return {
    ano: valor("year"),
    mes: valor("month"),
    dia: valor("day"),
    hora: valor("hour"),
    minuto: valor("minute"),
  };
}

export function dataLocalDaData(data: Date, fusoHorario: string): string {
  const { ano, mes, dia } = obterPartesNoFuso(data, fusoHorario);
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function diferencaEmDias(inicio: string, fim: string): number {
  return Math.round(
    (Date.parse(`${fim}T00:00:00.000Z`) -
      Date.parse(`${inicio}T00:00:00.000Z`)) /
      86_400_000,
  );
}

export function dataEstaNaJanelaAgendamento(
  hojeLocal: string,
  dataLocal: string,
  janelaAgendamentoDias: number,
): boolean {
  const diasAdiante = diferencaEmDias(hojeLocal, dataLocal);
  return diasAdiante >= 0 && diasAdiante <= janelaAgendamentoDias;
}

export function respeitaAntecedenciaMinima(
  agora: Date,
  inicio: Date,
  antecedenciaMinimaMinutos: number,
): boolean {
  return (
    inicio.getTime() >=
    agora.getTime() + antecedenciaMinimaMinutos * 60_000
  );
}

export function intervaloTerminaNoMesmoDia(
  inicio: Date,
  fim: Date,
  fusoHorario: string,
): boolean {
  if (fim <= inicio) return false;

  return (
    dataLocalDaData(inicio, fusoHorario) ===
    dataLocalDaData(new Date(fim.getTime() - 1), fusoHorario)
  );
}

export function intervaloEstaContidoEm(
  intervalo: IntervaloDoDia,
  janela: IntervaloDoDia,
): boolean {
  return (
    intervalo.inicioMinutos >= janela.inicioMinutos &&
    intervalo.fimMinutos <= janela.fimMinutos
  );
}

export function intervalosSeSobrepoem(
  primeiro: IntervaloDoDia,
  segundo: IntervaloDoDia,
): boolean {
  return (
    primeiro.inicioMinutos < segundo.fimMinutos &&
    segundo.inicioMinutos < primeiro.fimMinutos
  );
}

export function mascararEmail(email: string): string {
  const separador = email.lastIndexOf("@");
  if (separador <= 0) return "***";

  const usuario = email.slice(0, separador);
  const dominio = email.slice(separador + 1);
  const inicioVisivel = usuario.slice(0, Math.min(2, usuario.length));
  return `${inicioVisivel}***@${dominio}`;
}

export function mascararTelefoneWhatsapp(telefone: string): string {
  let digitos = telefone.replace(/\D/g, "");

  if (
    digitos.startsWith("55") &&
    (digitos.length === 12 || digitos.length === 13)
  ) {
    digitos = digitos.slice(2);
  }

  if (digitos.length === 11) {
    return `(${digitos.slice(0, 2)}) ${digitos[2]}****-${digitos.slice(-4)}`;
  }

  if (digitos.length === 10) {
    return `(${digitos.slice(0, 2)}) ****-${digitos.slice(-4)}`;
  }

  return `${"*".repeat(Math.max(4, digitos.length - 4))}-${digitos.slice(-4)}`;
}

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
