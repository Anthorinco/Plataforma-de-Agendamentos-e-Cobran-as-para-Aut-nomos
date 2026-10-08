import type { Prisma } from "@/gerado/prisma/client";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { membroAtendeServicos } from "@/modulos/equipe/regras";

type BancoEquipe = Pick<Prisma.TransactionClient, "membroEquipe">;

export async function exigirMembroDoPerfil(
  banco: BancoEquipe,
  perfilProfissionalId: string,
  membroEquipeId: string,
) {
  const membro = await banco.membroEquipe.findFirst({
    where: { id: membroEquipeId, perfilProfissionalId },
  });
  if (!membro)
    throw new ErroAplicacao(
      "NAO_ENCONTRADO",
      "O profissional não pertence à equipe deste estabelecimento.",
    );
  return membro;
}

export async function obterCandidatosEquipe(
  banco: BancoEquipe,
  perfilProfissionalId: string,
  servicoIds: readonly string[],
  membroEquipeId: string | null = null,
  permitirInativo = false,
) {
  const equipe = await banco.membroEquipe.findMany({
    where: { perfilProfissionalId },
    include: { servicos: { select: { id: true } } },
    orderBy: [{ nome: "asc" }, { id: "asc" }],
  });
  if (equipe.length === 0 && !membroEquipeId) return [null];
  const candidatos = equipe.filter(
    (membro) =>
      (membro.ativo || (permitirInativo && membro.id === membroEquipeId)) &&
      (!membroEquipeId || membro.id === membroEquipeId) &&
      ((permitirInativo && membro.id === membroEquipeId) ||
        membroAtendeServicos(
          { ...membro, servicoIds: membro.servicos.map(({ id }) => id) },
          servicoIds,
        )),
  );
  if (membroEquipeId && candidatos.length === 0) {
    throw new ErroAplicacao(
      "NAO_ENCONTRADO",
      "O profissional escolhido não está disponível para esses serviços. Escolha outro profissional.",
    );
  }
  return candidatos;
}
