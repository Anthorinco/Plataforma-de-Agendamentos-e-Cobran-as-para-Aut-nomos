import type Stripe from "stripe";
import { Prisma } from "@/gerado/prisma/client";

import { obterPrisma } from "@/compartilhado/prisma";
import { normalizarEventoAssinaturaStripe } from "@/compartilhado/stripe";
import { processarAtualizacaoAssinaturaStripe } from "@/modulos/assinaturas/processar-atualizacao-stripe";

const DURACAO_BLOQUEIO_MS = 60_000;

export type ResultadoEventoStripe =
  | "PROCESSADO"
  | "IGNORADO"
  | "REPETIDO"
  | "EM_PROCESSAMENTO";

type ResultadoReivindicacaoStripe = "PROCESSAR" | "REPETIDO" | "EM_PROCESSAMENTO";

function objetoId(evento: Stripe.Event): string | null {
  const objeto = evento.data.object as unknown;
  if (typeof objeto !== "object" || objeto === null || !("id" in objeto)) return null;
  const id = (objeto as { id?: unknown }).id;
  return typeof id === "string" ? id : null;
}

async function reivindicar(
  evento: Stripe.Event,
): Promise<ResultadoReivindicacaoStripe> {
  const prisma = obterPrisma();
  const agora = new Date();
  const bloqueadoAte = new Date(agora.getTime() + DURACAO_BLOQUEIO_MS);
  try {
    await prisma.eventoStripeRecebido.create({
      data: {
        id: evento.id,
        tipo: evento.type,
        objetoId: objetoId(evento),
        criadoStripeEm: new Date(evento.created * 1_000),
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

  const existente = await prisma.eventoStripeRecebido.findUnique({
    where: { id: evento.id },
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
  const atualizado = await prisma.eventoStripeRecebido.updateMany({
    where: {
      id: evento.id,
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

export async function processarEventoStripe(
  evento: Stripe.Event,
): Promise<ResultadoEventoStripe> {
  const reivindicacao = await reivindicar(evento);
  if (reivindicacao !== "PROCESSAR") return reivindicacao;
  const prisma = obterPrisma();
  try {
    const atualizacao = await normalizarEventoAssinaturaStripe(evento);
    const processado = atualizacao
      ? await processarAtualizacaoAssinaturaStripe(atualizacao)
      : false;
    const estado = processado ? "PROCESSADO" : "IGNORADO";
    await prisma.eventoStripeRecebido.update({
      where: { id: evento.id },
      data: {
        estado,
        bloqueadoAte: null,
        processadoEm: new Date(),
        erroCodigo: null,
      },
    });
    return estado;
  } catch (erro) {
    await prisma.eventoStripeRecebido.updateMany({
      where: { id: evento.id, estado: "PROCESSANDO" },
      data: {
        estado: "FALHOU",
        bloqueadoAte: null,
        erroCodigo: "STRIPE_PROCESSAMENTO_FALHOU",
      },
    });
    throw erro;
  }
}
