import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  buscarReservas: vi.fn(),
  buscarReserva: vi.fn(),
  criarNotificacao: vi.fn(),
  criarEntregas: vi.fn(),
  buscarEntregas: vi.fn(),
  buscarEntregaImediata: vi.fn(),
  reivindicarEntrega: vi.fn(),
  atualizarEntrega: vi.fn(),
  atualizarNotificacao: vi.fn(),
  atualizarNotificacoes: vi.fn(),
  enviarEmail: vi.fn(),
  enviarWhatsApp: vi.fn(),
  manutencao: vi.fn(),
  processarSaidasWhatsApp: vi.fn(),
  clerkClient: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    reserva: { findMany: dependencias.buscarReservas, findUnique: dependencias.buscarReserva },
    notificacaoReserva: {
      upsert: dependencias.criarNotificacao,
      update: dependencias.atualizarNotificacao,
      updateMany: dependencias.atualizarNotificacoes,
    },
    entregaNotificacao: {
      createMany: dependencias.criarEntregas,
      findMany: dependencias.buscarEntregas,
      findFirst: dependencias.buscarEntregaImediata,
      updateMany: dependencias.reivindicarEntrega,
      update: dependencias.atualizarEntrega,
    },
  }),
}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: dependencias.clerkClient,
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

import { processarLembretesDiarios, processarNotificacaoImediata } from "@/modulos/notificacoes/processar-lembretes";

function reservaImediata(estado: "AGUARDANDO_CONFIRMACAO" | "CONFIRMADA") {
  return {
    id: "reserva-1",
    estado,
    inicio: new Date("2026-10-01T17:00:00.000Z"),
    clienteNome: "Ana",
    clienteEmail: "ana@example.com",
    clienteTelefoneWhatsapp: "5579999999999",
    precoTotalCentavos: 4500,
    tokenPublico: "token-1",
    motivoRecusa: null,
    servicos: [{ nome: "Corte", tipoLocal: "ENDERECO_FIXO" }],
    perfilProfissional: {
      clerkUsuarioId: "clerk-1",
      nomePublico: "João",
      telefoneWhatsapp: "5579888888888",
      slug: "joao",
      fusoHorario: "America/Maceio",
      enderecoCompleto: "Rua A, 10",
      integracaoWhatsApp: { estado: "CONECTADA", botAtivo: true, nomeInstancia: "instancia-1" },
    },
  };
}

function prepararEntregaImediata(tipo: "NOVA_RESERVA_PROFISSIONAL" | "DECISAO_RESERVA_CLIENTE", reserva: ReturnType<typeof reservaImediata>) {
  dependencias.buscarReserva.mockResolvedValue({ estado: reserva.estado, inicio: reserva.inicio });
  dependencias.buscarEntregaImediata.mockResolvedValue({
    id: "entrega-1",
    canal: "WHATSAPP",
    notificacaoReservaId: "notificacao-1",
    proximaTentativaEm: new Date("2026-09-30T12:00:00.000Z"),
    notificacaoReserva: { estado: "AGENDADA", tipo, reserva },
  });
  dependencias.buscarEntregas.mockResolvedValue([{ estado: "ENVIADA", tentativas: 1 }]);
}

describe("entregas de lembretes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://agenda.example");
    dependencias.buscarReservas.mockResolvedValue([]);
    dependencias.buscarReserva.mockResolvedValue(null);
    dependencias.criarNotificacao.mockResolvedValue({ id: "notificacao-1" });
    dependencias.criarEntregas.mockResolvedValue({ count: 2 });
    dependencias.buscarEntregas.mockResolvedValue([]);
    dependencias.reivindicarEntrega.mockResolvedValue({ count: 1 });
    dependencias.atualizarEntrega.mockResolvedValue({});
    dependencias.atualizarNotificacao.mockResolvedValue({});
    dependencias.atualizarNotificacoes.mockResolvedValue({ count: 1 });
    dependencias.enviarEmail.mockResolvedValue("email-1");
    dependencias.enviarWhatsApp.mockResolvedValue({ identificadorExterno: "wa-1" });
    dependencias.manutencao.mockResolvedValue({});
    dependencias.processarSaidasWhatsApp.mockResolvedValue(0);
    dependencias.clerkClient.mockResolvedValue({ users: { getUser: async () => ({
      primaryEmailAddressId: "email-1",
      emailAddresses: [{ id: "email-1", emailAddress: "profissional@example.com" }],
    }) } });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("envia a nova reserva ao WhatsApp do profissional", async () => {
    prepararEntregaImediata("NOVA_RESERVA_PROFISSIONAL", reservaImediata("AGUARDANDO_CONFIRMACAO"));

    await processarNotificacaoImediata("notificacao-1");

    expect(dependencias.enviarWhatsApp).toHaveBeenCalledWith(
      "instancia-1", "5579888888888", expect.stringContaining("https://agenda.example/painel"),
    );
    expect(dependencias.enviarEmail).not.toHaveBeenCalled();
  });

  it("avisa o cliente por WhatsApp quando a reserva é confirmada", async () => {
    prepararEntregaImediata("DECISAO_RESERVA_CLIENTE", reservaImediata("CONFIRMADA"));

    await processarNotificacaoImediata("notificacao-1");

    expect(dependencias.enviarWhatsApp).toHaveBeenCalledWith(
      "instancia-1", "5579999999999", expect.stringContaining("https://agenda.example/reserva/token-1"),
    );
    expect(dependencias.enviarEmail).not.toHaveBeenCalled();
  });

  it("usa e-mail do profissional quando o WhatsApp está desconectado", async () => {
    const reserva = reservaImediata("AGUARDANDO_CONFIRMACAO");
    reserva.perfilProfissional.integracaoWhatsApp.estado = "DESCONECTADA";
    prepararEntregaImediata("NOVA_RESERVA_PROFISSIONAL", reserva);

    await processarNotificacaoImediata("notificacao-1");

    expect(dependencias.enviarWhatsApp).not.toHaveBeenCalled();
    expect(dependencias.enviarEmail).toHaveBeenCalledWith(expect.objectContaining({
      para: "profissional@example.com",
      texto: expect.stringContaining("Ana"),
    }));
    expect(dependencias.atualizarEntrega).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ estado: "ENVIADA", canal: "EMAIL" }),
    }));
  });

  it("agenda e-mail e WhatsApp 24 horas e 2 horas antes", async () => {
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
        agendadaPara: new Date("2026-08-22T12:00:00.000Z"),
      },
      create: expect.objectContaining({
        reservaId: "reserva-1",
        agendadaPara: new Date("2026-08-22T12:00:00.000Z"),
      }),
    });
    expect(dependencias.criarNotificacao).toHaveBeenCalledWith({
      where: {
        chaveIdempotencia: "lembrete-2h:reserva-1:2026-08-23T12:00:00.000Z",
      },
      update: {
        agendadaPara: new Date("2026-08-23T10:00:00.000Z"),
      },
      create: expect.objectContaining({
        reservaId: "reserva-1",
        agendadaPara: new Date("2026-08-23T10:00:00.000Z"),
      }),
    });
    expect(dependencias.criarEntregas).toHaveBeenCalledTimes(2);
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
      notificacaoReserva: { estado: "AGENDADA", tipo: "LEMBRETE_24_HORAS", reserva },
    };
    dependencias.buscarReserva.mockResolvedValue({ estado: reserva.estado, inicio: reserva.inicio });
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
        notificacaoReserva: { estado: "AGENDADA", tipo: "LEMBRETE_24_HORAS", reserva },
      },
    ]);
    dependencias.buscarReserva.mockResolvedValue({ estado: reserva.estado, inicio: reserva.inicio });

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
