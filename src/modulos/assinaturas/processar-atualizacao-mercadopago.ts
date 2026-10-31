import type { Prisma } from "@/gerado/prisma/client";

import { obterPrisma } from "@/compartilhado/prisma";
import type { AtualizacaoAssinaturaMercadoPago } from "@/compartilhado/mercadopago";
import { PLANO_ANUAL, PLANO_MENSAL } from "@/modulos/assinaturas/plano";

type BancoAssinaturas = Pick<Prisma.TransactionClient, "assinatura" | "eventoMercadoPagoRecebido">;

export async function processarAtualizacaoAssinaturaMercadoPago(
  atualizacao: AtualizacaoAssinaturaMercadoPago,
  banco?: BancoAssinaturas,
): Promise<boolean> {
  if (!atualizacao.estado) return false;
  const isPix = atualizacao.metodoPagamento === "pix";
  if (isPix) {
    const precoEsperado = atualizacao.diasAdicionaisPix === 30
      ? PLANO_MENSAL.precoCentavos
      : atualizacao.diasAdicionaisPix === 365 ? PLANO_ANUAL.precoCentavos : null;
    if (!atualizacao.pagamentoPixId || atualizacao.estado !== "ATIVA" ||
        !precoEsperado || atualizacao.moedaFatura !== "BRL" ||
        atualizacao.valorFaturaCentavos !== precoEsperado) {
      throw new Error("Identificador, valor ou moeda do pagamento Pix da assinatura inválido.");
    }
  }
  if (!banco) {
    const prisma = await obterPrisma();
    if (isPix) {
      return prisma.$transaction(
        (transacao) => processarAtualizacaoAssinaturaMercadoPago(atualizacao, transacao),
        { isolationLevel: "Serializable" },
      );
    }
    banco = prisma;
  }
  const filtrosOr = [
    ...(atualizacao.perfilProfissionalId
      ? [{ perfilProfissionalId: atualizacao.perfilProfissionalId }]
      : []),
    ...(atualizacao.mercadoPagoPreapprovalId
      ? [{ mercadoPagoPreapprovalId: atualizacao.mercadoPagoPreapprovalId }]
      : []),
  ];

  if (filtrosOr.length === 0) return false;

  const assinatura = await banco.assinatura.findFirst({
    where: {
      OR: filtrosOr,
    },
    select: {
      id: true,
      perfilProfissionalId: true,
      estado: true,
      mercadoPagoPreapprovalId: true,
      fimPeriodoAtual: true,
      fimTeste: true,
      ultimoEventoMercadoPagoId: true,
      ultimoEventoMercadoPagoCriadoEm: true,
    },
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

  const reciboPix = isPix ? {
    id: `credito_pix:${atualizacao.pagamentoPixId}`,
    tipo: "credito_pix",
    objetoId: atualizacao.pagamentoPixId!,
    estado: "PROCESSADO" as const,
    criadoMercadoPagoEm: atualizacao.eventoCriadoEm,
    processadoEm: new Date(),
    tentativas: 1,
  } : null;
  if (reciboPix) {
    const jaProcessado = await banco.eventoMercadoPagoRecebido.findFirst({
      where: { OR: [
        { id: reciboPix.id },
        { tipo: "payment", objetoId: reciboPix.objetoId, estado: "PROCESSADO" },
      ] },
      select: { id: true },
    });
    if (jaProcessado) return false;
    // Preserva créditos feitos pelo polling anterior à existência do recibo durável.
    if (assinatura.ultimoEventoMercadoPagoId === `payment_${reciboPix.objetoId}`) {
      await banco.eventoMercadoPagoRecebido.create({ data: reciboPix });
      return false;
    }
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
    // Se o usuário já tiver período pago futuro, estende a partir dele.
    // Se estiver em período de teste gratuito ativo, estende a partir do final do teste (não perde os dias grátis!).
    // Caso contrário, estende a partir de agora.
    const base =
      assinatura.fimPeriodoAtual && assinatura.fimPeriodoAtual > agora
        ? assinatura.fimPeriodoAtual
        : assinatura.fimTeste && assinatura.fimTeste > agora
          ? assinatura.fimTeste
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
            NOT: { ultimoEventoMercadoPagoId: atualizacao.eventoId },
            AND: [
              {
                OR: [
                  { ultimoEventoMercadoPagoCriadoEm: null },
                  { ultimoEventoMercadoPagoCriadoEm: { lte: atualizacao.eventoCriadoEm } },
                ],
              },
            ],
          }),
    },
    data: {
      ...(atualizacao.mercadoPagoPayerId
        ? { mercadoPagoPayerId: atualizacao.mercadoPagoPayerId }
        : {}),
      mercadoPagoPreapprovalId: isPix ? null : atualizacao.mercadoPagoPreapprovalId,
      ...(estado ? { estado } : {}),
      ...(fimPeriodoAtual ? { fimPeriodoAtual } : {}),
      ...(!isPix ||
      !assinatura.ultimoEventoMercadoPagoCriadoEm ||
      atualizacao.eventoCriadoEm >= assinatura.ultimoEventoMercadoPagoCriadoEm
        ? {
            ultimoEventoMercadoPagoId: atualizacao.eventoId,
            ultimoEventoMercadoPagoCriadoEm: atualizacao.eventoCriadoEm,
          }
        : {}),
    },
  });

  if (atualizadas.count === 1 && reciboPix) {
    // A PK do recibo e o crédito são persistidos na mesma transação serializável.
    await banco.eventoMercadoPagoRecebido.create({ data: reciboPix });
  }
  return atualizadas.count === 1;
}
