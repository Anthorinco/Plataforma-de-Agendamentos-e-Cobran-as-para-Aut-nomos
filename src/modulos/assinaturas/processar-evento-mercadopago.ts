import { Prisma } from "@/gerado/prisma/client";

import { obterPrisma } from "@/compartilhado/prisma";
import { normalizarEventoAssinaturaMercadoPago } from "@/compartilhado/mercadopago";
import type { AtualizacaoAssinaturaMercadoPago } from "@/compartilhado/mercadopago";
import { processarAtualizacaoAssinaturaMercadoPago } from "@/modulos/assinaturas/processar-atualizacao-mercadopago";
import { PLANO_ANUAL, PLANO_MENSAL } from "@/modulos/assinaturas/plano";

const DURACAO_BLOQUEIO_MS = 60_000;

export type ResultadoEventoMercadoPago =
  | "PROCESSADO"
  | "IGNORADO"
  | "REPETIDO"
  | "EM_PROCESSAMENTO";

type ResultadoReivindicacaoMercadoPago =
  | "PROCESSAR"
  | "REPETIDO"
  | "EM_PROCESSAMENTO";

export type EventoMercadoPagoPayload = Readonly<{
  id: string | number;
  action?: string;
  type?: string;
  data?: {
    id?: string | number;
  };
  date_created?: string;
  live_mode?: boolean;
}>;

function extrairObjetoId(evento: EventoMercadoPagoPayload): string | null {
  if (evento.data?.id !== undefined && evento.data.id !== null) {
    return String(evento.data.id).trim();
  }
  return null;
}

async function reivindicar(
  evento: EventoMercadoPagoPayload,
): Promise<ResultadoReivindicacaoMercadoPago> {
  const prisma = await obterPrisma();
  const agora = new Date();
  const bloqueadoAte = new Date(agora.getTime() + DURACAO_BLOQUEIO_MS);
  const eventoId = String(evento.id);
  const objetoId = extrairObjetoId(evento);
  const dataCriado = evento.date_created ? new Date(evento.date_created) : new Date();

  if (evento.type === "payment" && objetoId && typeof prisma.eventoMercadoPagoRecebido.findFirst === "function") {
    const jaProcessado = await prisma.eventoMercadoPagoRecebido.findFirst({
      where: { objetoId, estado: "PROCESSADO" },
    });
    if (jaProcessado) {
      return "REPETIDO";
    }
  }

  try {
    await prisma.eventoMercadoPagoRecebido.create({
      data: {
        id: eventoId,
        tipo: evento.type ?? "subscription_preapproval",
        objetoId,
        criadoMercadoPagoEm: Number.isNaN(dataCriado.getTime()) ? agora : dataCriado,
        estado: "PROCESSANDO",
        tentativas: 1,
        bloqueadoAte,
      },
    });
    return "PROCESSAR";
  } catch (erro) {
    if (!(erro instanceof Prisma.PrismaClientKnownRequestError) || erro.code !== "P2002") {
      throw erro;
    }
  }

  const existente = await prisma.eventoMercadoPagoRecebido.findUnique({
    where: { id: eventoId },
  });
  if (!existente) return "EM_PROCESSAMENTO";
  if (existente.estado === "PROCESSADO" || existente.estado === "IGNORADO") {
    return "REPETIDO";
  }
  if (
    existente.estado === "PROCESSANDO" &&
    existente.bloqueadoAte &&
    existente.bloqueadoAte > agora
  ) {
    return "EM_PROCESSAMENTO";
  }

  const atualizado = await prisma.eventoMercadoPagoRecebido.updateMany({
    where: {
      id: eventoId,
      OR: [
        { estado: { in: ["RECEBIDO", "FALHOU"] } },
        { estado: "PROCESSANDO", bloqueadoAte: { lte: agora } },
      ],
    },
    data: {
      estado: "PROCESSANDO",
      tentativas: { increment: 1 },
      bloqueadoAte,
      erroCodigo: null,
    },
  });

  return atualizado.count === 1 ? "PROCESSAR" : "EM_PROCESSAMENTO";
}

export async function processarEventoMercadoPago(
  evento: EventoMercadoPagoPayload,
  atualizacaoPrevia?: AtualizacaoAssinaturaMercadoPago | null,
): Promise<ResultadoEventoMercadoPago> {
  if (evento.type !== "subscription_preapproval" &&
      evento.type !== "subscription_authorized_payment" && evento.type !== "payment") {
    return "IGNORADO";
  }
  const reivindicacao = await reivindicar(evento);
  if (reivindicacao !== "PROCESSAR") return reivindicacao;

  const prisma = await obterPrisma();
  const eventoId = String(evento.id);

  try {
    const objetoId = extrairObjetoId(evento);
    const atualizacao = atualizacaoPrevia !== undefined ? atualizacaoPrevia : objetoId
      ? await normalizarEventoAssinaturaMercadoPago(objetoId, eventoId, evento.type)
      : null;

    if (atualizacao?.estado === "ATIVA") {
      if (atualizacao.metodoPagamento === "pix") {
        const precoEsperado =
          atualizacao.diasAdicionaisPix === 30
            ? PLANO_MENSAL.precoCentavos
            : atualizacao.diasAdicionaisPix === 365
              ? PLANO_ANUAL.precoCentavos
              : null;
        if (
          !precoEsperado ||
          atualizacao.moedaFatura !== "BRL" ||
          atualizacao.valorFaturaCentavos !== precoEsperado
        ) {
          throw new Error("Valor do pagamento PIX da assinatura não confere com a oferta.");
        }
      } else {
        const precoEsperado = atualizacao.frequenciaRecorrencia === 1 &&
            atualizacao.tipoFrequenciaRecorrencia === "months"
          ? PLANO_MENSAL.precoCentavos
          : atualizacao.frequenciaRecorrencia === 12 &&
              atualizacao.tipoFrequenciaRecorrencia === "months"
            ? PLANO_ANUAL.precoCentavos
            : null;
        if (atualizacao.planoId || !precoEsperado ||
            atualizacao.moedaRecorrencia !== "BRL" ||
            atualizacao.valorRecorrenciaCentavos !== precoEsperado ||
            atualizacao.moedaFatura !== "BRL" ||
            atualizacao.valorFaturaCentavos !== precoEsperado) {
          throw new Error("Valor ou recorrência da assinatura Mercado Pago não confere com a oferta.");
        }
      }
    }

    const processado = atualizacao
      ? await processarAtualizacaoAssinaturaMercadoPago(atualizacao)
      : false;

    const estado = processado ? "PROCESSADO" : "IGNORADO";

    await prisma.eventoMercadoPagoRecebido.update({
      where: { id: eventoId },
      data: {
        estado,
        bloqueadoAte: null,
        processadoEm: new Date(),
        erroCodigo: null,
      },
    });

    return estado;
  } catch (erro) {
    await prisma.eventoMercadoPagoRecebido.updateMany({
      where: { id: eventoId, estado: "PROCESSANDO" },
      data: {
        estado: "FALHOU",
        bloqueadoAte: null,
        erroCodigo: "MERCADOPAGO_PROCESSAMENTO_FALHOU",
      },
    });
    throw erro;
  }
}
