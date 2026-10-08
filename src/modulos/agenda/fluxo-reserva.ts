import type { ResultadoAction } from "@/compartilhado/contratos-action";
import type { HorarioDisponivelDTO } from "@/modulos/agenda/contratos";

type ResultadoHorarios = ResultadoAction<
  readonly HorarioDisponivelDTO[]
> | null;

export type EstadoFluxoReserva = (
  | Readonly<{
      etapa: "SERVICOS";
      servicoIds: readonly string[];
    }>
  | Readonly<{
      etapa: "HORARIO";
      servicoIds: readonly string[];
      dataLocal: string;
      resultadoHorarios: ResultadoHorarios;
      horario: HorarioDisponivelDTO | null;
    }>
  | Readonly<{
      etapa: "DADOS";
      servicoIds: readonly string[];
      dataLocal: string;
      resultadoHorarios: ResultadoHorarios;
      horario: HorarioDisponivelDTO;
    }>
) &
  Readonly<{ membroEquipeId?: string | null }>;

export type AcaoFluxoReserva =
  | Readonly<{ tipo: "SELECIONAR_PROFISSIONAL"; membroEquipeId: string | null }>
  | Readonly<{ tipo: "ALTERNAR_SERVICO"; servicoId: string }>
  | Readonly<{ tipo: "AVANCAR_HORARIO" }>
  | Readonly<{ tipo: "BUSCAR_HORARIOS"; dataLocal: string }>
  | Readonly<{
      tipo: "RECEBER_HORARIOS";
      dataLocal: string;
      membroEquipeId?: string | null;
      resultado: Exclude<ResultadoHorarios, null>;
    }>
  | Readonly<{ tipo: "SELECIONAR_HORARIO"; horario: HorarioDisponivelDTO }>
  | Readonly<{ tipo: "AVANCAR_DADOS" }>
  | Readonly<{ tipo: "VOLTAR_SERVICOS" }>
  | Readonly<{ tipo: "VOLTAR_HORARIO" }>;

export function criarEstadoInicialReserva(): EstadoFluxoReserva {
  return { etapa: "SERVICOS", servicoIds: [] };
}

export function reduzirFluxoReserva(
  estado: EstadoFluxoReserva,
  acao: AcaoFluxoReserva,
): EstadoFluxoReserva {
  if (acao.tipo === "SELECIONAR_PROFISSIONAL" && estado.etapa === "HORARIO") {
    return {
      ...estado,
      membroEquipeId: acao.membroEquipeId,
      resultadoHorarios: null,
      horario: null,
    };
  }
  if (acao.tipo === "ALTERNAR_SERVICO") {
    if (estado.etapa !== "SERVICOS") return estado;
    return {
      etapa: "SERVICOS",
      servicoIds: estado.servicoIds.includes(acao.servicoId)
        ? estado.servicoIds.filter((id) => id !== acao.servicoId)
        : [...estado.servicoIds, acao.servicoId],
    };
  }

  if (acao.tipo === "AVANCAR_HORARIO") {
    if (estado.etapa !== "SERVICOS" || estado.servicoIds.length === 0)
      return estado;
    return {
      etapa: "HORARIO",
      servicoIds: estado.servicoIds,
      dataLocal: "",
      resultadoHorarios: null,
      horario: null,
    };
  }

  if (acao.tipo === "BUSCAR_HORARIOS") {
    if (estado.etapa !== "HORARIO") return estado;
    return {
      ...estado,
      dataLocal: acao.dataLocal,
      resultadoHorarios: null,
      horario: null,
    };
  }

  if (acao.tipo === "RECEBER_HORARIOS") {
    if (
      estado.etapa !== "HORARIO" ||
      estado.dataLocal !== acao.dataLocal ||
      (estado.membroEquipeId ?? null) !== (acao.membroEquipeId ?? null)
    ) {
      return estado;
    }
    return { ...estado, resultadoHorarios: acao.resultado };
  }

  if (acao.tipo === "SELECIONAR_HORARIO") {
    if (estado.etapa !== "HORARIO") return estado;
    return { ...estado, horario: acao.horario };
  }

  if (acao.tipo === "AVANCAR_DADOS") {
    if (estado.etapa !== "HORARIO" || !estado.horario) return estado;
    return { ...estado, etapa: "DADOS", horario: estado.horario };
  }

  if (acao.tipo === "VOLTAR_SERVICOS") {
    return { etapa: "SERVICOS", servicoIds: estado.servicoIds };
  }

  if (acao.tipo === "VOLTAR_HORARIO" && estado.etapa === "DADOS") {
    return { ...estado, etapa: "HORARIO" };
  }

  return estado;
}
