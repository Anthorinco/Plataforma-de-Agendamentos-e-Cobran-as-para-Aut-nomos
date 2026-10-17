import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { incrementarContadorPublico } from "@/compartilhado/limite-publico";
import { obterPrisma } from "@/compartilhado/prisma";
import { cicloReserva } from "@/modulos/agenda/ciclo-reserva";
import { executarManutencaoOperacional } from "@/modulos/notificacoes/manutencao-operacional";

const prisma = await obterPrisma();

async function limparBanco() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "EntregaMensagemWhatsApp",
      "EventoWhatsAppRecebido",
      "SessaoWhatsApp",
      "IntegracaoWhatsApp",
      "EntregaNotificacao",
      "NotificacaoReserva",
      "EventoMercadoPagoRecebido",
      "HistoricoReserva",
      "SolicitacaoAlteracaoReserva",
      "ItemServicoReserva",
      "Reserva",
      "BloqueioAgenda",
      "JanelaAtendimento",
      "Servico",
      "DenunciaAvaliacao",
      "Avaliacao",
      "ContadorLimitePublico",
      "Assinatura",
      "PerfilProfissional"
    RESTART IDENTITY CASCADE
  `);
}

async function criarPerfil(sufixo = "a") {
  const agora = new Date();
  return prisma.perfilProfissional.create({
    data: {
      clerkUsuarioId: `clerk-${sufixo}-${randomUUID()}`,
      slug: `profissional-${sufixo}-${randomUUID().slice(0, 8)}`,
      nomePublico: `Profissional ${sufixo.toUpperCase()}`,
      categoria: "BARBEARIA",
      telefoneWhatsapp: `55799999999${sufixo === "a" ? "1" : "2"}`,
      instrucoesCobrancaExterna: "Pagamento externo combinado.",
      cidade: "Maceió",
      estado: "AL",
      fusoHorario: "UTC",
      antecedenciaMinimaMinutos: 0,
      janelaAgendamentoDias: 60,
      assinatura: {
        create: {
          estado: "ATIVA",
          inicioTeste: agora,
          fimTeste: new Date(agora.getTime() + 14 * 24 * 60 * 60_000),
        },
      },
      janelasAtendimento: {
        create: Array.from({ length: 7 }, (_, diaDaSemana) => ({
          diaDaSemana,
          inicioMinutos: 0,
          fimMinutos: 1_440,
        })),
      },
      servicos: {
        create: [
          {
            nome: "Serviço presencial",
            duracaoMinutos: 45,
            intervaloAposMinutos: 0,
            precoCentavos: 5_000,
            regraCobranca: "PRESENCIAL",
            tipoLocal: "ENDERECO_FIXO",
          },
          {
            nome: "Serviço com sinal",
            duracaoMinutos: 45,
            intervaloAposMinutos: 0,
            precoCentavos: 7_000,
            regraCobranca: "SINAL",
            valorSinalCentavos: 2_000,
            tipoLocal: "ENDERECO_FIXO",
          },
        ],
      },
    },
    include: { servicos: true },
  });
}

function dataFutura(hora: number): string {
  const data = new Date();
  data.setUTCDate(data.getUTCDate() + 3);
  data.setUTCHours(hora, 0, 0, 0);
  return data.toISOString();
}

function inputReserva(
  perfil: Awaited<ReturnType<typeof criarPerfil>>,
  servicoId: string,
  inicio: string,
  indice: number,
) {
  return {
    dados: {
      perfilSlug: perfil.slug,
      servicoIds: [servicoId],
      inicio,
      cliente: {
        nome: `Cliente ${indice}`,
        email: `cliente${indice}@example.com`,
        telefoneWhatsapp: `557988888${String(indice).padStart(4, "0")}`,
      },
      observacoes: null,
    },
    clienteClerkUsuarioId: null,
    origem: "CLIENTE" as const,
  };
}

beforeAll(async () => {
  await prisma.$queryRaw`SELECT 1`;
});

beforeEach(limparBanco);

afterAll(async () => {
  await prisma.$disconnect();
});

describe("concorrência e isolamento no PostgreSQL", () => {
  it("permite exatamente uma reserva quando dois clientes disputam o horário", async () => {
    const perfil = await criarPerfil();
    const servico = perfil.servicos.find(({ regraCobranca }) => regraCobranca === "PRESENCIAL")!;
    const inicio = dataFutura(9);

    const resultados = await Promise.allSettled([
      cicloReserva.criar(inputReserva(perfil, servico.id, inicio, 1)),
      cicloReserva.criar(inputReserva(perfil, servico.id, inicio, 2)),
    ]);

    expect(resultados.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(
      await prisma.reserva.count({
        where: {
          perfilProfissionalId: perfil.id,
          inicio: new Date(inicio),
          estado: { in: ["AGUARDANDO_CONFIRMACAO", "CONFIRMADA"] },
        },
      }),
    ).toBe(1);
  });

  it("resolve pagamento simultâneo com expiração sem estado intermediário", async () => {
    const perfil = await criarPerfil();
    const servico = perfil.servicos.find(({ regraCobranca }) => regraCobranca === "SINAL")!;
    const reserva = await cicloReserva.criar(
      inputReserva(perfil, servico.id, dataFutura(10), 1),
    );
    await prisma.reserva.update({
      where: { id: reserva.id },
      data: { expiraEm: new Date() },
    });

    await Promise.allSettled([
      cicloReserva.informarPagamento({
        dados: { tokenReserva: reserva.tokenPublico },
        origem: "CLIENTE",
      }),
      executarManutencaoOperacional(new Date()),
    ]);

    const final = await prisma.reserva.findUniqueOrThrow({ where: { id: reserva.id } });
    expect(final.estado).toBe("EXPIRADA");
    expect(
      await prisma.historicoReserva.count({
        where: { reservaId: reserva.id, estadoNovo: "EXPIRADA" },
      }),
    ).toBe(1);
  });

  it("permite somente uma decisão simultânea de confirmação ou recusa", async () => {
    const perfil = await criarPerfil();
    const servico = perfil.servicos.find(({ regraCobranca }) => regraCobranca === "PRESENCIAL")!;
    const reserva = await cicloReserva.criar(
      inputReserva(perfil, servico.id, dataFutura(11), 1),
    );

    const resultados = await Promise.allSettled([
      cicloReserva.decidir({
        dados: { reservaId: reserva.id, decisao: "CONFIRMAR", motivo: null },
        perfilProfissionalId: perfil.id,
      }),
      cicloReserva.decidir({
        dados: { reservaId: reserva.id, decisao: "RECUSAR", motivo: "Sem vaga." },
        perfilProfissionalId: perfil.id,
      }),
    ]);

    expect(resultados.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    const final = await prisma.reserva.findUniqueOrThrow({ where: { id: reserva.id } });
    expect(["CONFIRMADA", "RECUSADA"]).toContain(final.estado);
  });

  it("impede duas remarcações de ocuparem o mesmo novo horário", async () => {
    const perfil = await criarPerfil();
    const servico = perfil.servicos.find(({ regraCobranca }) => regraCobranca === "PRESENCIAL")!;
    const primeira = await cicloReserva.criar(
      inputReserva(perfil, servico.id, dataFutura(9), 1),
    );
    const segunda = await cicloReserva.criar(
      inputReserva(perfil, servico.id, dataFutura(10), 2),
    );
    for (const reserva of [primeira, segunda]) {
      await cicloReserva.decidir({
        dados: { reservaId: reserva.id, decisao: "CONFIRMAR", motivo: null },
        perfilProfissionalId: perfil.id,
      });
      await cicloReserva.solicitarAlteracao({
        dados: {
          tokenReserva: reserva.tokenPublico,
          tipo: "REMARCACAO",
          motivo: "Novo horário.",
          novoInicio: dataFutura(14),
        },
        origem: "CLIENTE",
      });
    }

    const resultados = await Promise.allSettled(
      [primeira, segunda].map((reserva) =>
        cicloReserva.decidirAlteracao({
          dados: { reservaId: reserva.id, decisao: "APROVAR", motivo: null },
          perfilProfissionalId: perfil.id,
        }),
      ),
    );
    expect(resultados.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(
      await prisma.reserva.count({
        where: {
          perfilProfissionalId: perfil.id,
          inicio: new Date(dataFutura(14)),
          estado: "CONFIRMADA",
        },
      }),
    ).toBe(1);
  });

  it("mantém o rate limit atômico sob rajada concorrente", async () => {
    const agora = new Date("2026-08-21T20:00:00.000Z");
    const resultados = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        incrementarContadorPublico({
          acao: "CRIAR_RESERVA",
          origemHash: "origem-hmac-teste",
          limite: 10,
          janelaMinutos: 15,
          agora,
        }),
      ),
    );
    expect(resultados.filter(({ status }) => status === "fulfilled")).toHaveLength(10);
    expect(resultados.filter(({ status }) => status === "rejected")).toHaveLength(10);
  });

  it("profissional B não decide a reserva do profissional A", async () => {
    const perfilA = await criarPerfil("a");
    const perfilB = await criarPerfil("b");
    const servico = perfilA.servicos.find(({ regraCobranca }) => regraCobranca === "PRESENCIAL")!;
    const reserva = await cicloReserva.criar(
      inputReserva(perfilA, servico.id, dataFutura(12), 1),
    );

    await expect(
      cicloReserva.decidir({
        dados: { reservaId: reserva.id, decisao: "CONFIRMAR", motivo: null },
        perfilProfissionalId: perfilB.id,
      }),
    ).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    expect(
      (await prisma.reserva.findUniqueOrThrow({ where: { id: reserva.id } })).estado,
    ).toBe("AGUARDANDO_CONFIRMACAO");
  });

  it("o histórico de reserva não pode ser alterado", async () => {
    const perfil = await criarPerfil();
    const servico = perfil.servicos.find(({ regraCobranca }) => regraCobranca === "PRESENCIAL")!;
    const reserva = await cicloReserva.criar(
      inputReserva(perfil, servico.id, dataFutura(13), 1),
    );
    const historico = await prisma.historicoReserva.findFirstOrThrow({
      where: { reservaId: reserva.id },
    });
    await expect(
      prisma.historicoReserva.update({
        where: { id: historico.id },
        data: { motivo: "tentativa de alteração" },
      }),
    ).rejects.toBeDefined();
  });
});
