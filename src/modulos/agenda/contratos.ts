import type {
  DataHoraISO,
  DataLocalISO,
  DinheiroCentavos,
} from "@/compartilhado/contratos-action";
import type { RegraCobranca } from "@/modulos/servicos/contratos";

export type DiaDaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type EstadoReserva =
  | "AGUARDANDO_PAGAMENTO"
  | "AGUARDANDO_CONFIRMACAO"
  | "CONFIRMADA"
  | "ALTERACAO_SOLICITADA"
  | "RECUSADA"
  | "CANCELADA"
  | "EXPIRADA"
  | "CONCLUIDA"
  | "NAO_COMPARECEU";

export type JanelaAtendimentoInput = Readonly<{
  diaDaSemana: DiaDaSemana;
  inicioMinutos: number;
  fimMinutos: number;
}>;

export type SalvarGradeSemanalInput = Readonly<{
  membroEquipeId?: string | null;
  janelas: readonly JanelaAtendimentoInput[];
}>;

export type GradeSemanalDTO = Readonly<{
  janelas: readonly (JanelaAtendimentoInput & { id: string })[];
}>;

export type ListarBloqueiosAgendaInput = Readonly<{
  membroEquipeId?: string | null;
  inicio: DataHoraISO;
  fim: DataHoraISO;
}>;

export type CriarBloqueioAgendaInput = Readonly<{
  membroEquipeId?: string | null;
  inicio: DataHoraISO;
  fim: DataHoraISO;
  motivo: string | null;
}>;

export type RemoverBloqueioAgendaInput = Readonly<{
  bloqueioId: string;
}>;

export type BloqueioAgendaDTO = Readonly<{
  id: string;
  inicio: DataHoraISO;
  fim: DataHoraISO;
  motivo: string | null;
}>;

export type CalcularHorariosDisponiveisInput = Readonly<{
  membroEquipeId?: string | null;
  tokenReserva?: string | null;
  perfilSlug: string;
  servicoIds: readonly string[];
  dataLocal: DataLocalISO;
}>;

export type HorarioDisponivelDTO = Readonly<{
  inicio: DataHoraISO;
  fim: DataHoraISO;
  duracaoAtendimentoMinutos: number;
  duracaoOcupacaoAgendaMinutos: number;
  precoTotalCentavos: DinheiroCentavos;
  valorAntecipadoCentavos: DinheiroCentavos;
}>;

export type ClienteReservaInput = Readonly<{
  nome: string;
  email: string;
  telefoneWhatsapp: string;
}>;

export type CriarReservaInput = Readonly<{
  membroEquipeId?: string | null;
  perfilSlug: string;
  servicoIds: readonly string[];
  inicio: DataHoraISO;
  cliente: ClienteReservaInput;
  observacoes: string | null;
  tokenTurnstile?: string | null;
}>;

export type ItemServicoReservaDTO = Readonly<{
  servicoId: string;
  nome: string;
  duracaoMinutos: number;
  intervaloAposMinutos: number;
  precoCentavos: DinheiroCentavos;
  regraCobranca: RegraCobranca;
  valorSinalCentavos: DinheiroCentavos | null;
}>;

export type TipoAlteracaoReserva = "CANCELAMENTO" | "REMARCACAO";

export type SolicitacaoAlteracaoDTO = Readonly<{
  tipo: TipoAlteracaoReserva;
  motivo: string;
  novoInicio: DataHoraISO | null;
  estadoAnterior:
    | "AGUARDANDO_PAGAMENTO"
    | "AGUARDANDO_CONFIRMACAO"
    | "CONFIRMADA";
  solicitadaEm: DataHoraISO;
}>;

export type PermissoesReservaDTO = Readonly<{
  podeInformarPagamento: boolean;
  podeConfirmar: boolean;
  podeRecusar: boolean;
  podeSolicitarCancelamento: boolean;
  podeSolicitarRemarcacao: boolean;
  podeDecidirAlteracao: boolean;
  podeConcluir: boolean;
  podeRegistrarFalta: boolean;
  podeAvaliar: boolean;
}>;

export type ReservaDTO = Readonly<{
  membroEquipe?: Readonly<{ id: string; nome: string }> | null;
  id: string;
  tokenPublico: string;
  estado: EstadoReserva;
  profissional: Readonly<{
    slug: string;
    nomePublico: string;
    telefoneWhatsapp: string;
    fusoHorario: string;
  }>;
  cliente: ClienteReservaInput;
  servicos: readonly ItemServicoReservaDTO[];
  inicio: DataHoraISO;
  fim: DataHoraISO;
  observacoes: string | null;
  precoTotalCentavos: DinheiroCentavos;
  valorAntecipadoCentavos: DinheiroCentavos;
  instrucoesCobrancaExterna: string | null;
  pagamentoInformadoEm: DataHoraISO | null;
  pagamentoConfirmadoEm: DataHoraISO | null;
  expiraEm: DataHoraISO | null;
  solicitacaoAlteracao: SolicitacaoAlteracaoDTO | null;
  permissoes: PermissoesReservaDTO;
}>;

export type ObterReservaPublicaInput = Readonly<{ tokenReserva: string }>;
export type InformarPagamentoInput = Readonly<{ tokenReserva: string }>;
export type DecisaoReserva = "CONFIRMAR" | "RECUSAR";

export type DecidirReservaInput = Readonly<{
  reservaId: string;
  decisao: DecisaoReserva;
  motivo: string | null;
}>;

export type SolicitarAlteracaoReservaInput = Readonly<{
  tokenReserva: string;
  tipo: TipoAlteracaoReserva;
  motivo: string;
  novoInicio: DataHoraISO | null;
}>;

export type DecisaoAlteracao = "APROVAR" | "RECUSAR";

export type DecidirSolicitacaoAlteracaoInput = Readonly<{
  reservaId: string;
  decisao: DecisaoAlteracao;
  motivo: string | null;
}>;

export type ResultadoAtendimento = "CONCLUIDA" | "NAO_COMPARECEU";

export type RegistrarResultadoAtendimentoInput = Readonly<{
  reservaId: string;
  resultado: ResultadoAtendimento;
  pagamentoPresencialConfirmado: boolean;
}>;

export type ListarAgendaInput = Readonly<{
  membroEquipeId?: string | null;
  inicio: DataHoraISO;
  fim: DataHoraISO;
  estados: readonly EstadoReserva[];
}>;

export type ResumoAgendaDTO = Readonly<{
  reservas: readonly ReservaDTO[];
  valores: Readonly<{
    recebidosCentavos: DinheiroCentavos;
    pendentesCentavos: DinheiroCentavos;
    previstosCentavos: DinheiroCentavos;
  }>;
}>;
