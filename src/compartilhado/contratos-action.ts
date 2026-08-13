export type DataHoraISO = string;
export type DataLocalISO = string;
export type DinheiroCentavos = number;

export type CodigoErroAction =
  | "DADOS_INVALIDOS"
  | "NAO_AUTENTICADO"
  | "NAO_AUTORIZADO"
  | "NAO_ENCONTRADO"
  | "CONFLITO"
  | "ESTADO_INVALIDO"
  | "ASSINATURA_INATIVA"
  | "LIMITE_EXCEDIDO"
  | "INTEGRACAO_INDISPONIVEL"
  | "ERRO_INTERNO";

export type ErroCampoDTO = Readonly<{
  campo: string;
  mensagens: readonly string[];
}>;

export type ErroActionDTO = Readonly<{
  codigo: CodigoErroAction;
  mensagem: string;
  campos: readonly ErroCampoDTO[];
}>;

export type ResultadoAction<T> =
  | Readonly<{ sucesso: true; dados: T }>
  | Readonly<{ sucesso: false; erro: ErroActionDTO }>;

export type PaginacaoInput = Readonly<{
  pagina: number;
  itensPorPagina: number;
}>;

export type PaginaDTO<T> = Readonly<{
  itens: readonly T[];
  pagina: number;
  itensPorPagina: number;
  totalItens: number;
  totalPaginas: number;
}>;
