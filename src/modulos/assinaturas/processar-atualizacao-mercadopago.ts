import type { Prisma } from "@/gerado/prisma/client";

import { obterPrisma } from "@/compartilhado/prisma";
import type { AtualizacaoAssinaturaMercadoPago } from "@/compartilhado/mercadopago";

type BancoAssinaturas = Pick<Prisma.TransactionClient, "assinatura">;

export async function processarAtualizacaoAssinaturaMercadoPago(
  atualizacao: AtualizacaoAssinaturaMercadoPago,
  banco: BancoAssinaturas = obterPrisma(),
): Promise<boolean> {
  if (!atualizacao.estado) return false;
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
        { mercadoPagoPreapprovalId: atualizacao.mercadoPagoPreapprovalId },
      ],
    },
    select: { id: true, perfilProfissionalId: true, estado: true, mercadoPagoPreapprovalId: true, fimPeriodoAtual: true },
  });

  if (!assinatura) return false;
  if (!assinatura.mercadoPagoPreapprovalId &&
      (assinatura.estado === "ATIVA" || assinatura.estado === "CANCELAMENTO_AGENDADO")) {
    return false;
  }
  if (atualizacao.perfilProfissionalId &&
      assinatura.perfilProfissionalId !== atualizacao.perfilProfissionalId) {
    return false;
  }
  if (assinatura.mercadoPagoPreapprovalId &&
      assinatura.mercadoPagoPreapprovalId !== atualizacao.mercadoPagoPreapprovalId) {
    return false;
  }

  const estado = atualizacao.estado === "INATIVA" &&
    assinatura.fimPeriodoAtual && assinatura.fimPeriodoAtual > new Date()
      ? "CANCELAMENTO_AGENDADO"
      : atualizacao.estado;

  const atualizadas = await banco.assinatura.updateMany({
    where: {
      id: assinatura.id,
      OR: [
        { mercadoPagoPreapprovalId: null },
        { mercadoPagoPreapprovalId: atualizacao.mercadoPagoPreapprovalId },
      ],
      NOT: { ultimoEventoMercadoPagoId: atualizacao.eventoId },
      AND: [{ OR: [
        { ultimoEventoMercadoPagoCriadoEm: null },
        { ultimoEventoMercadoPagoCriadoEm: { lte: atualizacao.eventoCriadoEm } },
      ] }],
    },
    data: {
      ...(atualizacao.mercadoPagoPayerId
        ? { mercadoPagoPayerId: atualizacao.mercadoPagoPayerId }
        : {}),
      mercadoPagoPreapprovalId: atualizacao.mercadoPagoPreapprovalId,
      ...(estado ? { estado } : {}),
      ...(atualizacao.fimPeriodoAtual ? { fimPeriodoAtual: atualizacao.fimPeriodoAtual } : {}),
      ultimoEventoMercadoPagoId: atualizacao.eventoId,
      ultimoEventoMercadoPagoCriadoEm: atualizacao.eventoCriadoEm,
    },
  });

  return atualizadas.count === 1;
}
