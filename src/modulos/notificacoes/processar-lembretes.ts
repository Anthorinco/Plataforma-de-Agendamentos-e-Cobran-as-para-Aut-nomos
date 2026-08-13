import { obterPrisma } from "@/compartilhado/prisma";
import { enviarEmail } from "@/compartilhado/resend";
import type {
  ProcessarLembretesInput,
  ProcessarLembretesOutput,
} from "@/modulos/notificacoes/contratos";
import { processarLembretesSchema } from "@/modulos/notificacoes/esquemas";

export async function processarLembretesDiarios(
  input: ProcessarLembretesInput,
): Promise<ProcessarLembretesOutput> {
  const { executadoEm } = processarLembretesSchema.parse(input);
  const agora = new Date(executadoEm);
  const limite = new Date(agora.getTime() + 48 * 60 * 60 * 1_000);
  const prisma = obterPrisma();
  const reservas = await prisma.reserva.findMany({
    where: {
      estado: "CONFIRMADA",
      inicio: { gt: agora, lte: limite },
    },
    include: { perfilProfissional: true, notificacoes: true },
  });
  let agendadas = 0;
  let ignoradas = 0;
  let falhas = 0;

  for (const reserva of reservas) {
    const existente = reserva.notificacoes.find(
      ({ tipo }) => tipo === "LEMBRETE_24_HORAS",
    );
    if (existente && existente.estado !== "FALHOU") {
      ignoradas += 1;
      continue;
    }
    const desejado = new Date(reserva.inicio.getTime() - 24 * 60 * 60 * 1_000);
    const agendarPara = desejado > agora ? desejado : undefined;
    const notificacao = existente
      ? await prisma.notificacaoReserva.update({
          where: { id: existente.id },
          data: { estado: "AGENDADA", erro: null, agendadaPara: desejado },
        })
      : await prisma.notificacaoReserva.create({
          data: {
            reservaId: reserva.id,
            tipo: "LEMBRETE_24_HORAS",
            estado: "AGENDADA",
            agendadaPara: desejado,
          },
        });
    try {
      const identificadorExterno = await enviarEmail({
        para: reserva.clienteEmail,
        assunto: `Lembrete: atendimento com ${reserva.perfilProfissional.nomePublico}`,
        texto: `Seu atendimento está marcado para ${reserva.inicio.toLocaleString("pt-BR", { timeZone: reserva.perfilProfissional.fusoHorario })}.`,
        agendarPara,
        chaveIdempotencia: `lembrete-24h/${notificacao.id}`,
      });
      await prisma.notificacaoReserva.update({
        where: { id: notificacao.id },
        data: {
          identificadorExterno,
          enviadaEm: agendarPara ? null : new Date(),
          estado: agendarPara ? "AGENDADA" : "ENVIADA",
        },
      });
      agendadas += 1;
    } catch (erro) {
      await prisma.notificacaoReserva.update({
        where: { id: notificacao.id },
        data: {
          estado: "FALHOU",
          erro: erro instanceof Error ? erro.message.slice(0, 500) : "Erro desconhecido",
        },
      });
      falhas += 1;
    }
  }

  return {
    examinadas: reservas.length,
    agendadas,
    ignoradas,
    falhas,
  };
}
