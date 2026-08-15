import type { DataHoraISO } from "@/compartilhado/contratos-action";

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
  fusoHorario: string;
  receberNovasReservas: boolean;
  somenteLeitura: boolean;
}>;

export type IniciarCheckoutAssinaturaInput = Readonly<{
  urlSucesso: string;
  urlCancelamento: string;
}>;

export type AbrirPortalAssinaturaInput = Readonly<{
  urlRetorno: string;
}>;

export type RedirecionamentoStripeDTO = Readonly<{ url: string }>;
