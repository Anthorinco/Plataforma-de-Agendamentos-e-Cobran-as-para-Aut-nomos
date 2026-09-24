import { describe, it, expect, vi, beforeEach } from "vitest";

const dependencias = vi.hoisted(() => ({
  prisma: {
    reserva: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    notificacaoReserva: {
      upsert: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    entregaNotificacao: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
      createMany: vi.fn(),
    },
    sessaoWhatsApp: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    eventoWhatsAppRecebido: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    contadorLimitePublico: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    historicoReserva: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
  enviarEmail: vi.fn(),
  clienteEvolution: {
    enviarTexto: vi.fn(),
  },
  processarMensagensWhatsAppPendentes: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => dependencias.prisma,
}));

vi.mock("@/compartilhado/resend", () => ({
  enviarEmail: dependencias.enviarEmail,
}));

vi.mock("@/modulos/integracoes/whatsapp/cliente-evolution", () => ({
  clienteEvolution: dependencias.clienteEvolution,
}));

vi.mock("@/modulos/integracoes/whatsapp/entregar-mensagem", () => ({
  processarMensagensWhatsAppPendentes: dependencias.processarMensagensWhatsAppPendentes,
}));

import { processarLembretesDiarios } from "@/modulos/notificacoes/processar-lembretes";
import { executarManutencaoOperacional } from "@/modulos/notificacoes/manutencao-operacional";

describe("TESTE DE FOGO — Concorrência e Resiliência em Cron Jobs e Notificações", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dependencias.prisma.sessaoWhatsApp.findMany.mockResolvedValue([]);
    dependencias.prisma.eventoWhatsAppRecebido.findMany.mockResolvedValue([]);
    dependencias.prisma.contadorLimitePublico.findMany.mockResolvedValue([]);
    dependencias.prisma.sessaoWhatsApp.deleteMany.mockResolvedValue({ count: 0 });
    dependencias.prisma.eventoWhatsAppRecebido.deleteMany.mockResolvedValue({ count: 0 });
    dependencias.prisma.contadorLimitePublico.deleteMany.mockResolvedValue({ count: 0 });
    dependencias.prisma.notificacaoReserva.update.mockResolvedValue({});
    dependencias.prisma.notificacaoReserva.updateMany.mockResolvedValue({ count: 1 });
    dependencias.prisma.notificacaoReserva.upsert.mockResolvedValue({ id: "notif-upsert-id" });
    dependencias.prisma.reserva.findUnique.mockResolvedValue({ estado: "CONFIRMADA", inicio: new Date("2026-10-11T10:00:00Z") });
    dependencias.prisma.entregaNotificacao.createMany.mockResolvedValue({ count: 2 });
    dependencias.prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") {
        return arg(dependencias.prisma);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return arg;
    });
    dependencias.processarMensagensWhatsAppPendentes.mockResolvedValue({
      totalMensagensPendentes: 0,
      totalMensagensProcessadas: 0,
    });
  });

  it("Disputa Concorrente de Workers no mesmo Lote: entregas bloqueadas atomicamente sem duplicação", async () => {
    const agora = new Date("2026-10-10T10:00:00Z");

    // Simulando 50 entregas pendentes no banco
    const entregasMock = Array.from({ length: 50 }, (_, i) => ({
      id: `entrega-${i}`,
      notificacaoReservaId: `notif-${i}`,
      canal: "EMAIL" as const,
      proximaTentativaEm: new Date("2026-10-10T09:00:00Z"),
      tentativas: 0,
      estado: "PENDENTE",
      bloqueadoAte: null,
      notificacaoReserva: {
        id: `notif-${i}`,
        estado: "AGENDADA",
        tipo: "LEMBRETE_24_HORAS",
        reserva: {
          id: `reserva-${i}`,
          estado: "CONFIRMADA",
          inicio: new Date("2026-10-11T10:00:00Z"),
          clienteEmail: `cliente${i}@exemplo.com`,
          perfilProfissional: {
            nomePublico: "Profissional Teste",
            fusoHorario: "America/Sao_Paulo",
          },
        },
      },
    }));

    // Simulação do estado atômico no banco em memória
    const entregasProcessadasPeloBanco = new Set<string>();

    dependencias.prisma.reserva.findMany.mockResolvedValue([]);
    dependencias.prisma.entregaNotificacao.findMany.mockImplementation(async () => {
      return entregasMock;
    });

    dependencias.prisma.entregaNotificacao.updateMany.mockImplementation(
      async ({ where }: { where: { id: string } }) => {
        // Atomic claim check
        if (entregasProcessadasPeloBanco.has(where.id)) {
          return { count: 0 }; // Já reivindicado por outro worker!
        }
        entregasProcessadasPeloBanco.add(where.id);
        return { count: 1 };
      },
    );

    dependencias.prisma.entregaNotificacao.update.mockResolvedValue({});
    dependencias.enviarEmail.mockResolvedValue("email-resend-id-123");

    // Executando 5 workers de cron simultâneos (ex: instâncias Vercel escaladas concorrentemente)
    const workers = Array.from({ length: 5 }, () =>
      processarLembretesDiarios({ executadoEm: agora.toISOString() }),
    );

    const resultados = await Promise.all(workers);

    // Todas as 50 entregas devem ter sido processadas no total somado de todos os workers
    const totalAgendadas = resultados.reduce((acc, r) => acc + r.agendadas, 0);
    expect(totalAgendadas).toBe(50);
    expect(entregasProcessadasPeloBanco.size).toBe(50);
    // Exatamente 50 e-mails enviados no Resend, NENHUM duplicado!
    expect(dependencias.enviarEmail).toHaveBeenCalledTimes(50);
  });

  it("Resiliência e Isolamento de Falhas Externas: falhas no provedor não abortam o restante do lote", async () => {
    const agora = new Date("2026-10-10T10:00:00Z");

    // 40 entregas: metade com sucesso, metade sofrendo erro de rede/timeout do Resend
    const entregasMock = Array.from({ length: 40 }, (_, i) => ({
      id: `entrega-${i}`,
      notificacaoReservaId: `notif-${i}`,
      canal: "EMAIL" as const,
      proximaTentativaEm: new Date("2026-10-10T09:00:00Z"),
      tentativas: 0,
      estado: "PENDENTE",
      bloqueadoAte: null,
      notificacaoReserva: {
        id: `notif-${i}`,
        estado: "AGENDADA",
        tipo: "LEMBRETE_24_HORAS",
        reserva: {
          id: `reserva-${i}`,
          estado: "CONFIRMADA",
          inicio: new Date("2026-10-11T10:00:00Z"),
          clienteEmail: `cliente${i}@exemplo.com`,
          perfilProfissional: {
            nomePublico: "Profissional Teste",
            fusoHorario: "America/Sao_Paulo",
          },
        },
      },
    }));

    dependencias.prisma.reserva.findMany.mockResolvedValue([]);
    dependencias.prisma.entregaNotificacao.findMany.mockResolvedValue(entregasMock);
    dependencias.prisma.entregaNotificacao.updateMany.mockResolvedValue({ count: 1 });
    dependencias.prisma.entregaNotificacao.update.mockResolvedValue({});

    // Paridades: pares têm sucesso, ímpares falham com erro de rede
    dependencias.enviarEmail.mockImplementation(async ({ para }: { para: string }) => {
      const idx = parseInt(para.replace("cliente", "").replace("@exemplo.com", ""), 10);
      if (idx % 2 !== 0) {
        throw new Error("Resend 429 Too Many Requests");
      }
      return `msg_${idx}`;
    });

    const resultado = await processarLembretesDiarios({ executadoEm: agora.toISOString() });

    expect(resultado.examinadas).toBe(40);
    expect(resultado.agendadas).toBe(20);
    expect(resultado.falhas).toBe(20);
    expect(resultado.ignoradas).toBe(0);

    // Verifica que as 20 falhas foram persistidas com erroCodigo EMAIL_FALHOU e agendadas para retry
    expect(dependencias.prisma.entregaNotificacao.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          estado: "FALHOU",
          erroCodigo: "EMAIL_FALHOU",
        }),
      }),
    );
  });

  it("Limpeza de Manutenção Concorrente: 500 reservas expiradas limpas atomicamente sem duplicação de histórico", async () => {
    const agora = new Date("2026-10-10T12:00:00Z");

    const reservasExpiradasMock = Array.from({ length: 500 }, (_, i) => ({
      id: `reserva-exp-${i}`,
    }));

    const expiradasAtomicamente = new Set<string>();

    dependencias.prisma.reserva.findMany.mockResolvedValue(reservasExpiradasMock);
    dependencias.prisma.sessaoWhatsApp.findMany.mockResolvedValue([]);
    dependencias.prisma.eventoWhatsAppRecebido.findMany.mockResolvedValue([]);
    dependencias.prisma.contadorLimitePublico.findMany.mockResolvedValue([]);

    dependencias.prisma.sessaoWhatsApp.deleteMany.mockResolvedValue({ count: 0 });
    dependencias.prisma.eventoWhatsAppRecebido.deleteMany.mockResolvedValue({ count: 0 });
    dependencias.prisma.contadorLimitePublico.deleteMany.mockResolvedValue({ count: 0 });

    dependencias.prisma.reserva.updateMany.mockImplementation(
      async ({ where }: { where: { id: string } }) => {
        if (expiradasAtomicamente.has(where.id)) {
          return { count: 0 }; // Já foi expirada por outra thread
        }
        expiradasAtomicamente.add(where.id);
        return { count: 1 };
      },
    );

    // Disparando 4 rotinas de manutenção operacional simultaneamente
    const rotinas = [
      executarManutencaoOperacional(agora),
      executarManutencaoOperacional(agora),
      executarManutencaoOperacional(agora),
      executarManutencaoOperacional(agora),
    ];

    const resultados = await Promise.all(rotinas);

    const totalExpiradas = resultados.reduce((acc, r) => acc + r.reservasExpiradas, 0);

    expect(totalExpiradas).toBe(500);
    expect(expiradasAtomicamente.size).toBe(500);
    // Exatamente 500 registros de histórico criados no total
    expect(dependencias.prisma.historicoReserva.create).toHaveBeenCalledTimes(500);
  });

  it("Idempotência de Agendamento Futuro: 5 execuções simultâneas com 10 reservas novas garantem chave única", async () => {
    const agora = new Date("2026-10-10T12:00:00Z");

    const reservasFuturas = Array.from({ length: 10 }, (_, i) => ({
      id: `reserva-futura-${i}`,
      inicio: new Date("2026-10-11T14:00:00Z"),
    }));

    dependencias.prisma.reserva.findMany.mockResolvedValue(reservasFuturas);
    dependencias.prisma.entregaNotificacao.findMany.mockResolvedValue([]);

    const chavesCriadas = new Set<string>();
    dependencias.prisma.notificacaoReserva.upsert.mockImplementation(
      async ({ where }: { where: { chaveIdempotencia: string } }) => {
        chavesCriadas.add(where.chaveIdempotencia);
        return { id: `notif-${where.chaveIdempotencia}` };
      },
    );

    const execucoes = Array.from({ length: 5 }, () =>
      processarLembretesDiarios({ executadoEm: agora.toISOString() }),
    );

    await Promise.all(execucoes);

    // Dez reservas geram um lembrete de 24h e outro de 2h, sem duplicatas.
    expect(chavesCriadas.size).toBe(20);
    for (let i = 0; i < 10; i++) {
      expect(chavesCriadas.has(`lembrete-24h:reserva-futura-${i}:2026-10-11T14:00:00.000Z`)).toBe(true);
      expect(chavesCriadas.has(`lembrete-2h:reserva-futura-${i}:2026-10-11T14:00:00.000Z`)).toBe(true);
    }
  });
});
