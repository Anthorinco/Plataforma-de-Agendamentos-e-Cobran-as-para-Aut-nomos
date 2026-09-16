import { obterPrisma } from "@/compartilhado/prisma";
import { enviarEmail } from "@/compartilhado/resend";
import { clienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { executarManutencaoOperacional } from "@/modulos/notificacoes/manutencao-operacional";
import { processarMensagensWhatsAppPendentes } from "@/modulos/integracoes/whatsapp/entregar-mensagem";
import type {
  ProcessarLembretesInput,
  ProcessarLembretesOutput,
} from "@/modulos/notificacoes/contratos";
import { processarLembretesSchema } from "@/modulos/notificacoes/esquemas";

const TAMANHO_LOTE = 50;
const DURACAO_BLOQUEIO_MS = 60_000;
const MAXIMO_TENTATIVAS = 3;

type EntregaDoLote = Awaited<ReturnType<typeof buscarEntregas>>[number];

function textoLembrete(entrega: EntregaDoLote): string {
  const reserva = entrega.notificacaoReserva.reserva;
  const perfil = reserva.perfilProfissional;
  const horario = reserva.inicio.toLocaleString("pt-BR", {
    timeZone: perfil.fusoHorario,
  });
  return `Lembrete: seu atendimento com ${perfil.nomePublico} está marcado para ${horario}.`;
}

async function garantirLembretesFuturos(agora: Date) {
  const prisma = obterPrisma();
  const limite = new Date(agora.getTime() + 60 * 24 * 60 * 60_000);
  const reservas = await prisma.reserva.findMany({
    where: {
      estado: "CONFIRMADA",
      inicio: { gt: agora, lte: limite },
      notificacoes: {
        none: { tipo: "LEMBRETE_24_HORAS", estado: { in: ["AGENDADA", "ENVIADA"] } },
      },
    },
    select: { id: true, inicio: true },
    take: TAMANHO_LOTE,
  });

  for (const reserva of reservas) {
    const agendadaPara = new Date(
      Math.max(agora.getTime(), reserva.inicio.getTime() - 24 * 60 * 60_000),
    );
    const chaveIdempotencia =
      `lembrete-24h:${reserva.id}:${reserva.inicio.toISOString()}`;
    const notificacao = await prisma.notificacaoReserva.upsert({
      where: { chaveIdempotencia },
      update: { estado: "AGENDADA", agendadaPara },
      create: {
        chaveIdempotencia,
        reservaId: reserva.id,
        tipo: "LEMBRETE_24_HORAS",
        estado: "AGENDADA",
        agendadaPara,
      },
    });
    await prisma.entregaNotificacao.createMany({
      data: ["EMAIL", "WHATSAPP"].map((canal) => ({
        notificacaoReservaId: notificacao.id,
        canal: canal as "EMAIL" | "WHATSAPP",
        proximaTentativaEm: agendadaPara,
      })),
      skipDuplicates: true,
    });
  }
}

async function buscarEntregas(agora: Date) {
  const horizonteEmail = new Date(agora.getTime() + 48 * 60 * 60_000);
  return obterPrisma().entregaNotificacao.findMany({
    where: {
      tentativas: { lt: MAXIMO_TENTATIVAS },
      OR: [
        {
          estado: { in: ["PENDENTE", "FALHOU"] },
          OR: [{ bloqueadoAte: null }, { bloqueadoAte: { lte: agora } }],
        },
        { estado: "PROCESSANDO", bloqueadoAte: { lte: agora } },
      ],
      AND: [
        {
          OR: [
            { canal: "EMAIL", proximaTentativaEm: { lte: horizonteEmail } },
            { canal: "WHATSAPP", proximaTentativaEm: { lte: agora } },
          ],
        },
      ],
      notificacaoReserva: { estado: "AGENDADA" },
    },
    orderBy: { proximaTentativaEm: "asc" },
    take: TAMANHO_LOTE,
    include: {
      notificacaoReserva: {
        include: {
          reserva: {
            include: {
              perfilProfissional: { include: { integracaoWhatsApp: true } },
            },
          },
        },
      },
    },
  });
}

async function atualizarEstadoAgregado(notificacaoReservaId: string) {
  const prisma = obterPrisma();
  const entregas = await prisma.entregaNotificacao.findMany({
    where: { notificacaoReservaId },
    select: { estado: true, tentativas: true },
  });
  const estado = entregas.every(({ estado: atual }) => atual === "ENVIADA")
    ? "ENVIADA"
    : entregas.every(({ estado: atual }) => atual === "CANCELADA")
      ? "CANCELADA"
      : entregas.every(
            ({ estado: atual, tentativas }) =>
              atual === "FALHOU" && tentativas >= MAXIMO_TENTATIVAS,
          )
        ? "FALHOU"
        : "AGENDADA";
  await prisma.notificacaoReserva.update({
    where: { id: notificacaoReservaId },
    data: { estado },
  });
}

async function processarEntrega(entrega: EntregaDoLote, agora: Date): Promise<boolean> {
  const prisma = obterPrisma();
  const reivindicada = await prisma.entregaNotificacao.updateMany({
    where: {
      id: entrega.id,
      tentativas: { lt: MAXIMO_TENTATIVAS },
      OR: [
        {
          estado: { in: ["PENDENTE", "FALHOU"] },
          OR: [{ bloqueadoAte: null }, { bloqueadoAte: { lte: agora } }],
        },
        { estado: "PROCESSANDO", bloqueadoAte: { lte: agora } },
      ],
    },
    data: {
      estado: "PROCESSANDO",
      tentativas: { increment: 1 },
      bloqueadoAte: new Date(agora.getTime() + DURACAO_BLOQUEIO_MS),
      erroCodigo: null,
    },
  });
  if (reivindicada.count !== 1) return false;

  const reserva = entrega.notificacaoReserva.reserva;
  if (reserva.estado !== "CONFIRMADA" || reserva.inicio <= agora) {
    await prisma.entregaNotificacao.update({
      where: { id: entrega.id },
      data: { estado: "CANCELADA", bloqueadoAte: null },
    });
    await atualizarEstadoAgregado(entrega.notificacaoReservaId);
    return false;
  }

  try {
    let identificadorExterno: string;
    if (entrega.canal === "EMAIL") {
      identificadorExterno = await enviarEmail({
        para: reserva.clienteEmail,
        assunto: `Lembrete: atendimento com ${reserva.perfilProfissional.nomePublico}`,
        texto: textoLembrete(entrega),
        agendarPara:
          entrega.proximaTentativaEm > agora ? entrega.proximaTentativaEm : undefined,
        chaveIdempotencia: `lembrete/${entrega.id}`,
      });
    } else {
      const integracao = reserva.perfilProfissional.integracaoWhatsApp;
      if (!integracao || integracao.estado !== "CONECTADA" || !integracao.botAtivo) {
        throw new Error("WHATSAPP_INDISPONIVEL");
      }
      const resultado = await clienteEvolution.enviarTexto(
        integracao.nomeInstancia,
        reserva.clienteTelefoneWhatsapp,
        `${textoLembrete(entrega)}\n\nPara consultar suas reservas, envie RESERVAS. Para agendar outro horário, envie MENU.`,
      );
      identificadorExterno = resultado.identificadorExterno;
    }

    await prisma.entregaNotificacao.update({
      where: { id: entrega.id },
      data: {
        estado: "ENVIADA",
        bloqueadoAte: null,
        enviadaEm: entrega.proximaTentativaEm > agora ? null : new Date(),
        identificadorExterno,
        erroCodigo: null,
      },
    });
    await atualizarEstadoAgregado(entrega.notificacaoReservaId);
    return true;
  } catch {
    await prisma.entregaNotificacao.update({
      where: { id: entrega.id },
      data: {
        estado: "FALHOU",
        bloqueadoAte: null,
        proximaTentativaEm: new Date(agora.getTime() + 15 * 60_000),
        erroCodigo:
          entrega.canal === "EMAIL" ? "EMAIL_FALHOU" : "WHATSAPP_FALHOU",
      },
    });
    await atualizarEstadoAgregado(entrega.notificacaoReservaId);
    return false;
  }
}

export async function processarLembretesDiarios(
  input: ProcessarLembretesInput,
): Promise<ProcessarLembretesOutput> {
  const { executadoEm } = processarLembretesSchema.parse(input);
  const agora = new Date(executadoEm);
  await garantirLembretesFuturos(agora);
  const entregas = await buscarEntregas(agora);
  let agendadas = 0;
  let ignoradas = 0;
  let falhas = 0;

  for (const entrega of entregas) {
    const enviada = await processarEntrega(entrega, agora);
    if (enviada) agendadas += 1;
    else if (
      entrega.notificacaoReserva.reserva.estado !== "CONFIRMADA" ||
      entrega.notificacaoReserva.reserva.inicio <= agora
    ) {
      ignoradas += 1;
    }
    else falhas += 1;
  }

  await processarMensagensWhatsAppPendentes(agora);
  await executarManutencaoOperacional(agora);

  return { examinadas: entregas.length, agendadas, ignoradas, falhas };
}
