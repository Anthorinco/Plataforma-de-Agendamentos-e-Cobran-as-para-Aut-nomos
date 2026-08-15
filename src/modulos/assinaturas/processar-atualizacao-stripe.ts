import type { Prisma } from "@/gerado/prisma/client";

import { obterPrisma } from "@/compartilhado/prisma";
import type { AtualizacaoAssinaturaStripe } from "@/compartilhado/stripe";

type BancoAssinaturas = Pick<Prisma.TransactionClient, "assinatura">;

export async function processarAtualizacaoAssinaturaStripe(
  atualizacao: AtualizacaoAssinaturaStripe,
  banco: BancoAssinaturas = obterPrisma(),
): Promise<boolean> {
  const assinatura = await banco.assinatura.findFirst({
    where: {
      OR: [
        ...(atualizacao.perfilProfissionalId
          ? [
              {
                perfilProfissionalId:
                  atualizacao.perfilProfissionalId,
              },
            ]
          : []),
        { stripeSubscriptionId: atualizacao.stripeSubscriptionId },
        { stripeCustomerId: atualizacao.stripeCustomerId },
      ],
    },
    select: { id: true },
  });

  if (!assinatura) return false;

  await banco.assinatura.update({
    where: { id: assinatura.id },
    data: {
      stripeCustomerId: atualizacao.stripeCustomerId,
      stripeSubscriptionId: atualizacao.stripeSubscriptionId,
      ...(atualizacao.estado ? { estado: atualizacao.estado } : {}),
      fimPeriodoAtual: atualizacao.fimPeriodoAtual,
    },
  });

  return true;
}
