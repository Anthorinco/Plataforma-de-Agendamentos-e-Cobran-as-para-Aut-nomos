import type { MembroEquipePublicoDTO } from "@/modulos/equipe/contratos";

export function membroAtendeServicos(
  membro: Pick<MembroEquipePublicoDTO, "atendeTodosServicos" | "servicoIds">,
  servicoIds: readonly string[],
): boolean {
  return (
    membro.atendeTodosServicos ||
    servicoIds.every((id) => membro.servicoIds.includes(id))
  );
}
