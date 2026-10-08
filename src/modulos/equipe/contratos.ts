import type {
  BloqueioAgendaDTO,
  GradeSemanalDTO,
} from "@/modulos/agenda/contratos";

export type MembroEquipePublicoDTO = Readonly<{
  id: string;
  nome: string;
  atendeTodosServicos: boolean;
  servicoIds: readonly string[];
}>;

export type EquipePublicaDTO = Readonly<{
  habilitada: boolean;
  membros: readonly MembroEquipePublicoDTO[];
}>;

export type MembroEquipeDTO = MembroEquipePublicoDTO &
  Readonly<{
    ativo: boolean;
    usaGradeDoPerfil: boolean;
    grade: GradeSemanalDTO;
    bloqueios: readonly BloqueioAgendaDTO[];
  }>;

export type SalvarMembroEquipeInput = Readonly<{
  membroEquipeId: string | null;
  nome: string;
  ativo: boolean;
  atendeTodosServicos: boolean;
  servicoIds: readonly string[];
  usaGradeDoPerfil: boolean;
}>;
