import { obterPrisma } from "@/compartilhado/prisma";
import { limparCacheDiretorioPublicado } from "@/modulos/perfis/consultas";

export async function excluirPerfilProfissionalPorClerkId(
  clerkUsuarioId: string,
): Promise<{ excluido: boolean; perfilId?: string; slug?: string }> {
  const prisma = await obterPrisma();

  const perfil = await prisma.perfilProfissional.findUnique({
    where: { clerkUsuarioId },
    select: { id: true, slug: true },
  });

  if (!perfil) {
    return { excluido: false };
  }

  await prisma.$transaction(async (tx) => {
    // 1. Busca todas as reservas do perfil
    const reservas = await tx.reserva.findMany({
      where: { perfilProfissionalId: perfil.id },
      select: { id: true },
    });
    const idsReservas = reservas.map((r) => r.id);

    if (idsReservas.length > 0) {
      // 2. Permite a exclusão dos históricos nesta transação e os remove (possuem trigger imutável e onDelete: Restrict)
      await tx.$executeRawUnsafe("SET LOCAL app.permitir_exclusao_historico = 'true'");
      await tx.historicoReserva.deleteMany({
        where: { reservaId: { in: idsReservas } },
      });

      // 3. Remove as reservas (itens e notificações possuem onDelete: Cascade)
      await tx.reserva.deleteMany({
        where: { id: { in: idsReservas } },
      });
    }

    // 4. Remove o perfil (serviços, janelas, bloqueios, avaliações, assinatura e whatsapp possuem Cascade)
    await tx.perfilProfissional.delete({
      where: { id: perfil.id },
    });
  });

  limparCacheDiretorioPublicado();

  return { excluido: true, perfilId: perfil.id, slug: perfil.slug };
}
