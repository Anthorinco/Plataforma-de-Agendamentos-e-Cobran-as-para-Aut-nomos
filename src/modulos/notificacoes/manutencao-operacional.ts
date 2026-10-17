import { obterPrisma } from "@/compartilhado/prisma";

const TAMANHO_LOTE = 500;

export type ResultadoManutencaoOperacional = Readonly<{
  reservasExpiradas: number;
  sessoesRemovidas: number;
  eventosWhatsAppRemovidos: number;
  contadoresRemovidos: number;
}>;

export async function executarManutencaoOperacional(
  agora = new Date(),
): Promise<ResultadoManutencaoOperacional> {
  const prisma = await obterPrisma();
  const reservas = await prisma.reserva.findMany({
    where: {
      estado: "AGUARDANDO_PAGAMENTO",
      expiraEm: { lte: agora },
    },
    orderBy: { expiraEm: "asc" },
    take: TAMANHO_LOTE,
    select: { id: true },
  });

  let reservasExpiradas = 0;
  await prisma.$transaction(async (transacao) => {
    for (const reserva of reservas) {
      const atualizada = await transacao.reserva.updateMany({
        where: {
          id: reserva.id,
          estado: "AGUARDANDO_PAGAMENTO",
          expiraEm: { lte: agora },
        },
        data: { estado: "EXPIRADA" },
      });
      if (atualizada.count !== 1) continue;
      reservasExpiradas += 1;
      await transacao.historicoReserva.create({
        data: {
          reservaId: reserva.id,
          estadoAnterior: "AGUARDANDO_PAGAMENTO",
          estadoNovo: "EXPIRADA",
          ator: "SISTEMA",
          motivo: "Prazo para informar o pagamento encerrado.",
        },
      });
    }
  });

  const limiteSessao = new Date(agora.getTime() - 24 * 60 * 60_000);
  const limiteEvento = new Date(agora.getTime() - 30 * 24 * 60 * 60_000);
  const [sessoes, eventos, contadores] = await Promise.all([
    prisma.sessaoWhatsApp.findMany({
      where: { expiraEm: { lte: limiteSessao } },
      take: TAMANHO_LOTE,
      select: { id: true },
    }),
    prisma.eventoWhatsAppRecebido.findMany({
      where: {
        recebidoEm: { lte: limiteEvento },
        estado: { in: ["PROCESSADO", "FALHOU"] },
      },
      take: TAMANHO_LOTE,
      select: { id: true },
    }),
    prisma.contadorLimitePublico.findMany({
      where: { expiraEm: { lte: agora } },
      take: TAMANHO_LOTE,
      select: { id: true },
    }),
  ]);

  const [sessoesRemovidas, eventosRemovidos, contadoresRemovidos] =
    await prisma.$transaction([
      prisma.sessaoWhatsApp.deleteMany({
        where: { id: { in: sessoes.map(({ id }) => id) } },
      }),
      prisma.eventoWhatsAppRecebido.deleteMany({
        where: { id: { in: eventos.map(({ id }) => id) } },
      }),
      prisma.contadorLimitePublico.deleteMany({
        where: { id: { in: contadores.map(({ id }) => id) } },
      }),
    ]);

  return {
    reservasExpiradas,
    sessoesRemovidas: sessoesRemovidas.count,
    eventosWhatsAppRemovidos: eventosRemovidos.count,
    contadoresRemovidos: contadoresRemovidos.count,
  };
}
