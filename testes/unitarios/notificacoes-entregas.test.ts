import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  buscarReservas: vi.fn(),
  criarNotificacao: vi.fn(),
  criarEntregas: vi.fn(),
  buscarEntregas: vi.fn(),
  reivindicarEntrega: vi.fn(),
  atualizarEntrega: vi.fn(),
  atualizarNotificacao: vi.fn(),
  enviarEmail: vi.fn(),
  enviarWhatsApp: vi.fn(),
  manutencao: vi.fn(),
  processarSaidasWhatsApp: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    reserva: { findMany: dependencias.buscarReservas },
    notificacaoReserva: {
      upsert: dependencias.criarNotificacao,
      update: dependencias.atualizarNotificacao,
    },
    entregaNotificacao: {
      createMany: dependencias.criarEntregas,
      findMany: dependencias.buscarEntregas,
      updateMany: dependencias.reivindicarEntrega,
      update: dependencias.atualizarEntrega,
    },
  }),
}));
vi.mock("@/compartilhado/resend", () => ({
  enviarEmail: dependencias.enviarEmail,
}));
vi.mock("@/modulos/integracoes/whatsapp/cliente-evolution", () => ({
  clienteEvolution: { enviarTexto: dependencias.enviarWhatsApp },
}));
vi.mock("@/modulos/integracoes/whatsapp/entregar-mensagem", () => ({
  processarMensagensWhatsAppPendentes: dependencias.processarSaidasWhatsApp,
}));
vi.mock("@/modulos/notificacoes/manutencao-operacional", () => ({
  executarManutencaoOperacional: dependencias.manutencao,
}));

import { processarLembretesDiarios } from "@/modulos/notificacoes/processar-lembretes";

describe("entregas de lembretes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dependencias.buscarReservas.mockResolvedValue([]);
    dependencias.criarNotificacao.mockResolvedValue({ id: "notificacao-1" });
    dependencias.criarEntregas.mockResolvedValue({ count: 2 });
    dependencias.buscarEntregas.mockResolvedValue([]);
    dependencias.reivindicarEntrega.mockResolvedValue({ count: 1 });
    dependencias.atualizarEntrega.mockResolvedValue({});
    dependencias.atualizarNotificacao.mockResolvedValue({});
    dependencias.enviarEmail.mockResolvedValue("email-1");
    dependencias.enviarWhatsApp.mockResolvedValue({ identificadorExterno: "wa-1" });
    dependencias.manutencao.mockResolvedValue({});
    dependencias.processarSaidasWhatsApp.mockResolvedValue(0);
  });

  it("agenda cada canal exatamente 24 horas antes", async () => {
    const inicio = new Date("2026-08-23T12:00:00.000Z");
    dependencias.buscarReservas.mockResolvedValue([{ id: "reserva-1", inicio }]);

    await processarLembretesDiarios({
      executadoEm: "2026-08-21T12:00:00.000Z",
    });

    expect(dependencias.criarNotificacao).toHaveBeenCalledWith({
      where: {
        chaveIdempotencia: "lembrete-24h:reserva-1:2026-08-23T12:00:00.000Z",
      },
      update: {
        estado: "AGENDADA",
        agendadaPara: new Date("2026-08-22T12:00:00.000Z"),
      },
      create: expect.objectContaining({
        reservaId: "reserva-1",
        agendadaPara: new Date("2026-08-22T12:00:00.000Z"),
      }),
    });
    expect(dependencias.criarEntregas).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ canal: "EMAIL" }),
        expect.objectContaining({ canal: "WHATSAPP" }),
      ],
      skipDuplicates: true,
    });
  });

  it("mantém o e-mail enviado quando o WhatsApp falha", async () => {
    const agora = new Date("2026-08-22T12:00:00.000Z");
    const reserva = {
      estado: "CONFIRMADA",
      clienteEmail: "cliente@example.com",
      clienteTelefoneWhatsapp: "5579999999999",
      inicio: new Date("2026-08-23T12:00:00.000Z"),
      perfilProfissional: {
        nomePublico: "Profissional",
        fusoHorario: "UTC",
        integracaoWhatsApp: {
          estado: "CONECTADA",
          botAtivo: true,
          nomeInstancia: "instancia-1",
        },
      },
    };
    const base = {
      notificacaoReservaId: "notificacao-1",
      proximaTentativaEm: agora,
      notificacaoReserva: { estado: "AGENDADA", reserva },
    };
    const entregas = [
      { ...base, id: "entrega-email", canal: "EMAIL" },
      { ...base, id: "entrega-whatsapp", canal: "WHATSAPP" },
    ];
    dependencias.buscarEntregas.mockImplementation(
      async (argumentos: { include?: unknown }) =>
        argumentos.include
          ? entregas
          : [
              { estado: "ENVIADA", tentativas: 1 },
              { estado: "FALHOU", tentativas: 1 },
            ],
    );
    dependencias.enviarWhatsApp.mockRejectedValue(new Error("indisponível"));

    const resultado = await processarLembretesDiarios({
      executadoEm: agora.toISOString(),
    });

    expect(resultado).toEqual({
      examinadas: 2,
      agendadas: 1,
      ignoradas: 0,
      falhas: 1,
    });
    expect(dependencias.enviarEmail).toHaveBeenCalledTimes(1);
    expect(dependencias.enviarWhatsApp).toHaveBeenCalledTimes(1);
    expect(dependencias.atualizarEntrega).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "entrega-email" },
        data: expect.objectContaining({ estado: "ENVIADA" }),
      }),
    );
    expect(dependencias.atualizarEntrega).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "entrega-whatsapp" },
        data: expect.objectContaining({ estado: "FALHOU" }),
      }),
    );
  });

  it("cancela um lembrete atrasado depois do início do atendimento", async () => {
    const agora = new Date("2026-08-23T13:00:00.000Z");
    const reserva = {
      estado: "CONFIRMADA",
      clienteEmail: "cliente@example.com",
      clienteTelefoneWhatsapp: "5579999999999",
      inicio: new Date("2026-08-23T12:00:00.000Z"),
      perfilProfissional: {
        nomePublico: "Profissional",
        fusoHorario: "UTC",
        integracaoWhatsApp: null,
      },
    };
    dependencias.buscarEntregas.mockResolvedValue([
      {
        id: "entrega-atrasada",
        canal: "WHATSAPP",
        notificacaoReservaId: "notificacao-1",
        proximaTentativaEm: new Date("2026-08-22T12:00:00.000Z"),
        notificacaoReserva: { estado: "AGENDADA", reserva },
      },
    ]);

    const resultado = await processarLembretesDiarios({
      executadoEm: agora.toISOString(),
    });

    expect(resultado).toEqual({
      examinadas: 1,
      agendadas: 0,
      ignoradas: 1,
      falhas: 0,
    });
    expect(dependencias.enviarWhatsApp).not.toHaveBeenCalled();
    expect(dependencias.atualizarEntrega).toHaveBeenCalledWith({
      where: { id: "entrega-atrasada" },
      data: { estado: "CANCELADA", bloqueadoAte: null },
    });
  });
});
