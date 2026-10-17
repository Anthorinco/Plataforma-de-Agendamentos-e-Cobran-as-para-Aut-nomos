import { obterPrisma } from "@/compartilhado/prisma";
import { clerkClient } from "@clerk/nextjs/server";
import { enviarEmail } from "@/compartilhado/resend";
import { clienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { executarManutencaoOperacional } from "@/modulos/notificacoes/manutencao-operacional";
import { processarMensagensWhatsAppPendentes } from "@/modulos/integracoes/whatsapp/entregar-mensagem";
import { mensagemDecisaoReserva, mensagemNovaReserva } from "@/modulos/notificacoes/mensagens-reserva";
import { calcularHorarioLembrete } from "@/modulos/notificacoes/horario-lembrete";
import { invalidarEsperaCron } from "@/modulos/notificacoes/espera-cron";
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
  const nomeAtendimento = reserva.membroEquipeNome ? `${reserva.membroEquipeNome} em ${perfil.nomePublico}` : perfil.nomePublico;
  const horario = reserva.inicio.toLocaleString("pt-BR", {
    timeZone: perfil.fusoHorario,
    hour12: false,
    hourCycle: "h23",
  });
  if (entrega.notificacaoReserva.tipo === "LEMBRETE_2_HORAS") {
    const hora = reserva.inicio.toLocaleTimeString("pt-BR", {
      timeZone: perfil.fusoHorario,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      hourCycle: "h23",
    });
    return `⏰ Seu atendimento com ${nomeAtendimento} é daqui a 2 horas (às ${hora}). Estamos te esperando!`;
  }
  return `Lembrete: seu atendimento com ${nomeAtendimento} está marcado para ${horario}.`;
}

async function garantirLembretesFuturos(agora: Date) {
  const prisma = await obterPrisma();
  const limite = new Date(agora.getTime() + 60 * 24 * 60 * 60_000);
  for (const { tipo, horas, chave } of [
    { tipo: "LEMBRETE_24_HORAS" as const, horas: 24 as const, chave: "24h" },
    { tipo: "LEMBRETE_2_HORAS" as const, horas: 2 as const, chave: "2h" },
  ]) {
    const reservas = await prisma.reserva.findMany({
      where: {
        estado: "CONFIRMADA",
        inicio: { gt: horas === 2 ? new Date(agora.getTime() + 2 * 60 * 60_000) : agora, lte: limite },
        notificacoes: { none: { tipo, estado: { in: ["AGENDADA", "ENVIADA", "FALHOU"] } } },
      },
      select: { id: true, inicio: true },
      orderBy: { inicio: "asc" },
      take: TAMANHO_LOTE,
    });

    for (const reserva of reservas) {
      const agendadaPara = calcularHorarioLembrete(reserva.inicio, horas, agora);
      if (!agendadaPara) continue;
      const chaveIdempotencia = `lembrete-${chave}:${reserva.id}:${reserva.inicio.toISOString()}`;
      const notificacao = await prisma.notificacaoReserva.upsert({
        where: { chaveIdempotencia },
        update: { agendadaPara },
        create: { chaveIdempotencia, reservaId: reserva.id, tipo, estado: "AGENDADA", agendadaPara },
      });
      if (notificacao.estado === "CANCELADA") {
        await prisma.notificacaoReserva.updateMany({
          where: { id: notificacao.id, estado: "CANCELADA" },
          data: { estado: "AGENDADA" },
        });
        await prisma.entregaNotificacao.updateMany({
          where: { notificacaoReservaId: notificacao.id, estado: "CANCELADA" },
          data: { estado: "PENDENTE", tentativas: 0, proximaTentativaEm: agendadaPara, bloqueadoAte: null, erroCodigo: null },
        });
      }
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
}

async function buscarEntregas(agora: Date) {
  return (await obterPrisma()).entregaNotificacao.findMany({
    where: {
      tentativas: { lt: MAXIMO_TENTATIVAS },
      OR: [
        {
          estado: { in: ["PENDENTE", "FALHOU"] },
          OR: [{ bloqueadoAte: null }, { bloqueadoAte: { lte: agora } }],
        },
        { estado: "PROCESSANDO", bloqueadoAte: { lte: agora } },
      ],
      proximaTentativaEm: { lte: agora },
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
              servicos: { orderBy: { ordem: "asc" } },
            },
          },
        },
      },
    },
  });
}

async function atualizarEstadoAgregado(notificacaoReservaId: string) {
  const prisma = await obterPrisma();
  const entregas = await prisma.entregaNotificacao.findMany({
    where: { notificacaoReservaId },
    select: { estado: true, tentativas: true },
  });
  const terminou = entregas.every(({ estado, tentativas }) =>
    estado === "ENVIADA" || estado === "CANCELADA" || (estado === "FALHOU" && tentativas >= MAXIMO_TENTATIVAS),
  );
  const estado = !terminou
    ? "AGENDADA"
    : entregas.some(({ estado }) => estado === "FALHOU")
      ? "FALHOU"
      : entregas.some(({ estado }) => estado === "ENVIADA")
        ? "ENVIADA"
        : "CANCELADA";
  await prisma.notificacaoReserva.updateMany({
    where: { id: notificacaoReservaId, estado: "AGENDADA" },
    data: { estado },
  });
}

async function processarEntrega(entrega: EntregaDoLote, agora: Date): Promise<boolean> {
  const prisma = await obterPrisma();
  const reivindicada = await prisma.entregaNotificacao.updateMany({
    where: {
      id: entrega.id,
      notificacaoReserva: { estado: "AGENDADA" },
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
  const tipo = entrega.notificacaoReserva.tipo;
  const lembrete = tipo === "LEMBRETE_24_HORAS" || tipo === "LEMBRETE_2_HORAS";
  const atual = await prisma.reserva.findUnique({
    where: { id: reserva.id },
    select: { estado: true, inicio: true },
  });
  const decisaoDesatualizada = tipo === "DECISAO_RESERVA_CLIENTE" &&
    atual?.estado !== "CONFIRMADA" && atual?.estado !== "RECUSADA";
  const novaDesatualizada = tipo === "NOVA_RESERVA_PROFISSIONAL" &&
    (atual?.estado === "RECUSADA" || atual?.estado === "CANCELADA" || atual?.estado === "EXPIRADA");
  if (!atual || (lembrete && (atual.estado !== "CONFIRMADA" || atual.inicio <= agora || atual.inicio.getTime() !== reserva.inicio.getTime())) || decisaoDesatualizada || novaDesatualizada) {
    await prisma.entregaNotificacao.update({
      where: { id: entrega.id },
      data: { estado: "CANCELADA", bloqueadoAte: null },
    });
    await atualizarEstadoAgregado(entrega.notificacaoReservaId);
    return false;
  }

  try {
    let identificadorExterno: string;
    let canal = entrega.canal;
    const profissional = reserva.perfilProfissional;
    const texto = tipo === "NOVA_RESERVA_PROFISSIONAL"
      ? mensagemNovaReserva(reserva)
      : tipo === "DECISAO_RESERVA_CLIENTE"
        ? mensagemDecisaoReserva(reserva)
        : textoLembrete(entrega);
    if (entrega.canal === "EMAIL") {
      identificadorExterno = await enviarEmail({
        para: tipo === "NOVA_RESERVA_PROFISSIONAL" ? await emailProfissional(profissional.clerkUsuarioId) : reserva.clienteEmail,
        assunto: tipo === "NOVA_RESERVA_PROFISSIONAL" ? "Novo agendamento recebido" : tipo === "DECISAO_RESERVA_CLIENTE" ? "Atualização do seu agendamento" : `Lembrete: atendimento com ${profissional.nomePublico}`,
        texto,
        chaveIdempotencia: `notificacao/${entrega.id}`,
      });
    } else {
      const integracao = profissional.integracaoWhatsApp;
      try {
        if (!integracao || integracao.estado !== "CONECTADA" || !integracao.botAtivo) {
          throw new Error("WHATSAPP_INDISPONIVEL");
        }
        const resultado = await clienteEvolution.enviarTexto(
          integracao.nomeInstancia,
          tipo === "NOVA_RESERVA_PROFISSIONAL" ? profissional.telefoneWhatsapp : reserva.clienteTelefoneWhatsapp,
          lembrete ? `${texto}\n\nPara consultar suas reservas, envie RESERVAS. Para agendar outro horário, envie MENU.` : texto,
        );
        identificadorExterno = resultado.identificadorExterno;
      } catch (erro) {
        if (lembrete) throw erro;
        identificadorExterno = await enviarEmail({
          para: tipo === "NOVA_RESERVA_PROFISSIONAL" ? await emailProfissional(profissional.clerkUsuarioId) : reserva.clienteEmail,
          assunto: tipo === "NOVA_RESERVA_PROFISSIONAL" ? "Novo agendamento recebido" : "Atualização do seu agendamento",
          texto,
          chaveIdempotencia: `notificacao/${entrega.id}`,
        });
        canal = "EMAIL";
      }
    }

    await prisma.entregaNotificacao.update({
      where: { id: entrega.id },
      data: {
        estado: "ENVIADA",
        bloqueadoAte: null,
        enviadaEm: new Date(),
        identificadorExterno,
        canal,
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

async function emailProfissional(clerkUsuarioId: string): Promise<string> {
  const clerk = await clerkClient();
  const usuario = await clerk.users.getUser(clerkUsuarioId);
  const principal = usuario.emailAddresses.find((endereco: { id: string }) => endereco.id === usuario.primaryEmailAddressId);
  const email = principal?.emailAddress || usuario.emailAddresses[0]?.emailAddress;
  if (!email) throw new Error("EMAIL_PROFISSIONAL_INDISPONIVEL");
  return email;
}

export async function processarNotificacaoImediata(notificacaoId: string): Promise<void> {
  const entrega = await (await obterPrisma()).entregaNotificacao.findFirst({
    where: { notificacaoReservaId: notificacaoId, estado: { in: ["PENDENTE", "FALHOU"] } },
    include: { notificacaoReserva: { include: { reserva: { include: { perfilProfissional: { include: { integracaoWhatsApp: true } }, servicos: { orderBy: { ordem: "asc" } } } } } } },
  });
  if (entrega) {
    try {
      await processarEntrega(entrega, new Date());
    } finally {
      await invalidarEsperaCron();
    }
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
      (["LEMBRETE_24_HORAS", "LEMBRETE_2_HORAS"].includes(entrega.notificacaoReserva.tipo) &&
        (entrega.notificacaoReserva.reserva.estado !== "CONFIRMADA" || entrega.notificacaoReserva.reserva.inicio <= agora)) ||
      (entrega.notificacaoReserva.tipo === "DECISAO_RESERVA_CLIENTE" &&
        !["CONFIRMADA", "RECUSADA"].includes(entrega.notificacaoReserva.reserva.estado))
    ) {
      ignoradas += 1;
    }
    else falhas += 1;
  }

  await processarMensagensWhatsAppPendentes(agora);
  await executarManutencaoOperacional(agora);

  return { examinadas: entregas.length, agendadas, ignoradas, falhas };
}
