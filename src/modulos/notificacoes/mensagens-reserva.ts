import { formatarDataHora, formatarDinheiro } from "@/compartilhado/formatacao";

type ReservaMensagem = Readonly<{
  membroEquipeNome?: string | null;
  clienteNome: string;
  inicio: Date;
  precoTotalCentavos: number;
  tokenPublico: string;
  motivoRecusa: string | null;
  estado: string;
  servicos: readonly { nome: string; tipoLocal: "ENDERECO_FIXO" | "DOMICILIO_CLIENTE" | "LOCAL_COMBINADO" }[];
  perfilProfissional: {
    nomePublico: string;
    slug: string;
    fusoHorario: string;
    enderecoCompleto: string | null;
  };
}>;

function urlApp(caminho: string): string {
  const origem = process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.NODE_ENV === "production" ? null : "http://localhost:3000");
  if (!origem) throw new Error("APP_URL_INDISPONIVEL");
  return new URL(caminho, origem).toString();
}

export function mensagemNovaReserva(reserva: ReservaMensagem): string {
  const horario = formatarDataHora(reserva.inicio.toISOString(), reserva.perfilProfissional.fusoHorario);
  const situacao = reserva.estado === "AGUARDANDO_PAGAMENTO"
    ? "O cliente ainda precisa informar o pagamento."
    : "Acesse seu painel para aprovar ou recusar:";
  return `🔔 Novo agendamento recebido!\n\nCliente: ${reserva.clienteNome}\nServiço: ${reserva.servicos.map(({ nome }) => nome).join(", ")}${reserva.membroEquipeNome ? `\nProfissional: ${reserva.membroEquipeNome}` : ""}\nData/Hora: ${horario}\nValor: ${formatarDinheiro(reserva.precoTotalCentavos)}\n\n${situacao}\n${urlApp("/painel")}`;
}

export function mensagemDecisaoReserva(reserva: ReservaMensagem): string {
  const horario = formatarDataHora(reserva.inicio.toISOString(), reserva.perfilProfissional.fusoHorario);
  if (reserva.estado === "RECUSADA") {
    return `Seu agendamento com ${reserva.perfilProfissional.nomePublico} para ${horario} foi recusado.\nMotivo: ${reserva.motivoRecusa || "Não informado"}\n\nEscolha outro horário: ${urlApp(`/p/${reserva.perfilProfissional.slug}`)}`;
  }
  const locais = new Set(reserva.servicos.map(({ tipoLocal }) => tipoLocal));
  const local = locais.size > 1
    ? "Confirme os locais dos serviços com o profissional."
    : locais.has("DOMICILIO_CLIENTE")
      ? "Atendimento a domicílio, no endereço combinado com você."
      : locais.has("LOCAL_COMBINADO")
        ? "A combinar com o profissional."
        : reserva.perfilProfissional.enderecoCompleto || "Consulte o profissional para combinar o local.";
  return `✅ Seu agendamento foi CONFIRMADO!\n\nProfissional: ${reserva.membroEquipeNome ?? reserva.perfilProfissional.nomePublico}${reserva.membroEquipeNome ? `\nEstabelecimento: ${reserva.perfilProfissional.nomePublico}` : ""}\nHorário: ${horario}\nLocal: ${local}\n\nAcompanhe sua reserva: ${urlApp(`/reserva/${reserva.tokenPublico}`)}`;
}
