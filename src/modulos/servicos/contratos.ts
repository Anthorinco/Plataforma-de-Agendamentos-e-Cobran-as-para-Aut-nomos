import type { DinheiroCentavos } from "@/compartilhado/contratos-action";

export type RegraCobranca =
  | "PRESENCIAL"
  | "SINAL"
  | "INTEGRAL_ANTECIPADO";

export type TipoLocal =
  | "ENDERECO_FIXO"
  | "DOMICILIO_CLIENTE"
  | "LOCAL_COMBINADO";

export type SalvarServicoInput = Readonly<{
  servicoId: string | null;
  nome: string;
  descricao: string | null;
  duracaoMinutos: number;
  intervaloAposMinutos: number;
  precoCentavos: DinheiroCentavos;
  regraCobranca: RegraCobranca;
  valorSinalCentavos: DinheiroCentavos | null;
  tipoLocal: TipoLocal;
}>;

export type AlterarStatusServicoInput = Readonly<{
  servicoId: string;
  ativo: boolean;
}>;

export type ListarServicosPublicosInput = Readonly<{
  perfilSlug: string;
}>;

export type ServicoDTO = Readonly<{
  id: string;
  nome: string;
  descricao: string | null;
  duracaoMinutos: number;
  intervaloAposMinutos: number;
  precoCentavos: DinheiroCentavos;
  regraCobranca: RegraCobranca;
  valorSinalCentavos: DinheiroCentavos | null;
  tipoLocal: TipoLocal;
  ativo: boolean;
}>;
