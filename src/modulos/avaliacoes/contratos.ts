import type {
  DataHoraISO,
  PaginaDTO,
  PaginacaoInput,
} from "@/compartilhado/contratos-action";

export type ListarAvaliacoesInput = Readonly<{
  perfilSlug: string;
  paginacao: PaginacaoInput;
}>;

export type AvaliacaoDTO = Readonly<{
  id: string;
  nomeAutor: string;
  nota: 1 | 2 | 3 | 4 | 5;
  comentario: string;
  publicadaEm: DataHoraISO;
}>;

export type EnviarAvaliacaoInput = Readonly<{
  perfilSlug: string;
  nomeAutor: string;
  nota: 1 | 2 | 3 | 4 | 5;
  comentario: string;
  tokenTurnstile: string;
  tokenReserva?: string | null;
}>;

export type DenunciarAvaliacaoInput = Readonly<{
  avaliacaoId: string;
  emailContato: string;
  motivo: string;
  tokenTurnstile: string;
}>;

export type DenunciaAvaliacaoDTO = Readonly<{
  protocolo: string;
  recebidaEm: DataHoraISO;
}>;

export type PaginaAvaliacoesDTO = PaginaDTO<AvaliacaoDTO>;
