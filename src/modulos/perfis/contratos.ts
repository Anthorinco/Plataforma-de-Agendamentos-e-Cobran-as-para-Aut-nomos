import type {
  PaginaDTO,
  PaginacaoInput,
} from "@/compartilhado/contratos-action";

export const CATEGORIAS_PADRAO: ReadonlyArray<{ id: string; rotulo: string }> = [
  { id: "TATUAGEM", rotulo: "Tatuador(a) / Piercer" },
  { id: "BARBEARIA", rotulo: "Barbeiro(a)" },
  { id: "CABELEIREIRO", rotulo: "Cabeleireiro(a)" },
  { id: "MANICURE", rotulo: "Manicure & Pedicure" },
  { id: "MAQUIAGEM", rotulo: "Maquiador(a)" },
  { id: "ESTETICA", rotulo: "Esteticista / Sobrancelhas" },
  { id: "MASSOTERAPIA", rotulo: "Massoterapeuta / Fisioterapeuta" },
  { id: "PERSONAL_TRAINER", rotulo: "Personal Trainer / Fitness" },
  { id: "PSICOLOGIA", rotulo: "Psicólogo(a) / Terapeuta" },
  { id: "FOTOGRAFIA", rotulo: "Fotógrafo(a) / Audiovisual" },
  { id: "CONSULTORIA", rotulo: "Consultor(a) / Mentor" },
];

export type CategoriaProfissional = string;

export type ItemCategoriaDTO = Readonly<{
  id: string;
  rotulo: string;
}>;

export type SalvarPerfilProfissionalInput = Readonly<{
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  biografia: string | null;
  telefoneWhatsapp: string;
  instagram: string | null;
  enderecoCompleto: string | null;
  instrucoesCobrancaExterna: string | null;
  cidade: string;
  estado: string;
  fusoHorario: string;
  antecedenciaMinimaMinutos: number;
  janelaAgendamentoDias: number;
}>;

export type PendenciaPerfil =
  | "NOME_PUBLICO"
  | "CATEGORIA"
  | "WHATSAPP"
  | "CIDADE"
  | "ESTADO"
  | "INSTRUCOES_COBRANCA"
  | "SERVICO_ATIVO"
  | "JANELA_ATENDIMENTO"
  | "ASSINATURA";

export type PerfilProfissionalDTO = Readonly<{
  id: string;
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  biografia: string | null;
  fotoUrl: string | null;
  telefoneWhatsapp: string;
  instagram: string | null;
  enderecoCompleto: string | null;
  instrucoesCobrancaExterna: string | null;
  cidade: string;
  estado: string;
  fusoHorario: string;
  antecedenciaMinimaMinutos: number;
  janelaAgendamentoDias: number;
  visivelNoDiretorio: boolean;
  pendencias: readonly PendenciaPerfil[];
}>;

export type BuscarDiretorioInput = Readonly<{
  categoria: CategoriaProfissional | null;
  cidade: string | null;
  busca: string | null;
  paginacao: PaginacaoInput;
}>;

export type PerfilDiretorioDTO = Readonly<{
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  fotoUrl: string | null;
  cidade: string;
  estado: string;
  mediaAvaliacoes: number | null;
  quantidadeAvaliacoes: number;
}>;

export type ObterPerfilPublicoInput = Readonly<{
  slug: string;
}>;

export type PerfilPublicoDTO = Readonly<{
  slug: string;
  nomePublico: string;
  categoria: CategoriaProfissional;
  biografia: string | null;
  fotoUrl: string | null;
  telefoneWhatsapp: string;
  instagram: string | null;
  enderecoCompleto: string | null;
  cidade: string;
  estado: string;
  fusoHorario: string;
  urlAtendimentoWhatsapp: string | null;
}>;

export type PaginaPerfisDiretorioDTO = PaginaDTO<PerfilDiretorioDTO>;
