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

  const isVitalicio =
    assinatura.estado === "ATIVA" &&
    Boolean(
      assinatura.fimPeriodoAtual &&
        new Date(assinatura.fimPeriodoAtual).getFullYear() >= 2090,
    );
  if (isVitalicio) {
    return false;
  }

  const isPix = atualizacao.metodoPagamento === "pix";

  if (!isPix) {
    if (
      !assinatura.mercadoPagoPreapprovalId &&
      (assinatura.estado === "ATIVA" || assinatura.estado === "CANCELAMENTO_AGENDADO")
    ) {
      return false;
    }
  }

  if (
    atualizacao.perfilProfissionalId &&
    assinatura.perfilProfissionalId !== atualizacao.perfilProfissionalId
  ) {
    return false;
  }

  if (
    !isPix &&
    atualizacao.mercadoPagoPreapprovalId &&
    assinatura.mercadoPagoPreapprovalId &&
    assinatura.mercadoPagoPreapprovalId !== atualizacao.mercadoPagoPreapprovalId
  ) {
    return false;
  }

  let fimPeriodoAtual = atualizacao.fimPeriodoAtual;
  if (isPix && atualizacao.diasAdicionaisPix) {
    const agora = new Date();
    const base =
      assinatura.fimPeriodoAtual && assinatura.fimPeriodoAtual > agora
        ? assinatura.fimPeriodoAtual
        : agora;
    fimPeriodoAtual = new Date(
      base.getTime() + atualizacao.diasAdicionaisPix * 24 * 60 * 60 * 1000,
    );
  }

  const estado =
    !isPix &&
    atualizacao.estado === "INATIVA" &&
    assinatura.fimPeriodoAtual &&
    assinatura.fimPeriodoAtual > new Date()
      ? "CANCELAMENTO_AGENDADO"
      : atualizacao.estado;

  const atualizadas = await banco.assinatura.updateMany({
    where: {
      id: assinatura.id,
      ...(isPix
        ? {}
        : {
            OR: [
              { mercadoPagoPreapprovalId: null },
              { mercadoPagoPreapprovalId: atualizacao.mercadoPagoPreapprovalId },
            ],
          }),
      NOT: { ultimoEventoMercadoPagoId: atualizacao.eventoId },
      AND: [
        {
          OR: [
            { ultimoEventoMercadoPagoCriadoEm: null },
            { ultimoEventoMercadoPagoCriadoEm: { lte: atualizacao.eventoCriadoEm } },
          ],
        },
      ],
    },
    data: {
      ...(atualizacao.mercadoPagoPayerId
        ? { mercadoPagoPayerId: atualizacao.mercadoPagoPayerId }
        : {}),
      ...(isPix
        ? {}
        : {
            mercadoPagoPreapprovalId: atualizacao.mercadoPagoPreapprovalId,
          }),
      ...(estado ? { estado } : {}),
      ...(fimPeriodoAtual ? { fimPeriodoAtual } : {}),
      ultimoEventoMercadoPagoId: atualizacao.eventoId,
      ultimoEventoMercadoPagoCriadoEm: atualizacao.eventoCriadoEm,
    },
  });

  return atualizadas.count === 1;
}
