import { exigirUsuarioAutenticado } from "@/compartilhado/autenticacao";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import { assinaturaPermiteReservas } from "@/modulos/perfis/regras";

export async function exigirPerfilProfissional(escrita: boolean) {
  const usuario = await exigirUsuarioAutenticado();
  const perfil = await (await obterPrisma()).perfilProfissional.findUnique({
    where: { clerkUsuarioId: usuario.clerkUsuarioId },
    include: { assinatura: true },
  });

  if (!perfil) {
    throw new ErroAplicacao(
      "NAO_ENCONTRADO",
      "Crie seu perfil profissional para continuar.",
    );
  }

  if (
    escrita &&
    !assinaturaPermiteReservas(perfil.assinatura, new Date())
  ) {
    throw new ErroAplicacao(
      "ASSINATURA_INATIVA",
      "Seu painel está em modo somente leitura.",
    );
  }

  return perfil;
}
