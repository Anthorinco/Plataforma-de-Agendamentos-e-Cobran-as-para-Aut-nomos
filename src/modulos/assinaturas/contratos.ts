import type { DataHoraISO } from "@/compartilhado/contratos-action";
import type { CicloAssinatura } from "@/modulos/assinaturas/plano";

export type EstadoAssinatura =
  | "TESTE_ATIVO"
  | "ATIVA"
  | "PAGAMENTO_ATRASADO"
  | "CANCELAMENTO_AGENDADO"
  | "INATIVA";

export type AssinaturaDTO = Readonly<{
  estado: EstadoAssinatura;
  inicioTeste: DataHoraISO;
  fimTeste: DataHoraISO;
  fimPeriodoAtual: DataHoraISO | null;
  cobrancaMercadoPago: boolean;
  fusoHorario: string;
  receberNovasReservas: boolean;
  somenteLeitura: boolean;
}>;

export type IniciarCheckoutAssinaturaInput = Readonly<{ ciclo: CicloAssinatura }>;

export type RedirecionamentoCheckoutDTO = Readonly<{ url: string }>;

export type CancelarAssinaturaInput = void;
export type ResultadoCancelamentoDTO = Readonly<{ cancelado: boolean }>;

export type DadosPixAssinaturaDTO = Readonly<{
  pagamentoId: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string | null;
  expiraEm: string | null;
  valorCentavos: number;
  ciclo: CicloAssinatura;
}>;

export type StatusPagamentoPixDTO = Readonly<{
  status: string;
  pago: boolean;
}>;

export type ConsultarStatusPixInput = Readonly<{
  pagamentoId: string;
}>;

