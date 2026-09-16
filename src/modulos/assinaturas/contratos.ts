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
  fusoHorario: string;
  receberNovasReservas: boolean;
  somenteLeitura: boolean;
}>;

export type IniciarCheckoutAssinaturaInput = Readonly<{ ciclo: CicloAssinatura }>;

export type AbrirPortalAssinaturaInput = void;

export type RedirecionamentoStripeDTO = Readonly<{ url: string }>;
