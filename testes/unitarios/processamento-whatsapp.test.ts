import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  buscarSessao: vi.fn(),
  criarEvento: vi.fn(),
  atualizarEvento: vi.fn(),
  buscarPerfil: vi.fn(),
  buscarReserva: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    sessaoWhatsApp: { findUnique: dependencias.buscarSessao },
    eventoWhatsAppRecebido: {
      create: dependencias.criarEvento,
      update: dependencias.atualizarEvento,
    },
    perfilProfissional: { findUnique: dependencias.buscarPerfil },
    reserva: { findFirst: dependencias.buscarReserva },
  }),
}));

import { processarEventoWhatsApp } from "@/modulos/integracoes/whatsapp/processar-evento";

describe("filtro de conversas pessoais", () => {
  beforeEach(() => vi.clearAllMocks());

  it("não cria sessão, evento nem resposta quando falta o código de ativação", async () => {
    dependencias.buscarSessao.mockResolvedValue(null);
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    await expect(
      processarEventoWhatsApp(
        {
          id: "integracao-a",
          perfilProfissionalId: "perfil-a",
          nomeInstancia: "instancia-a",
          codigoAtivacaoPublico: "codigo_correto",
          estado: "CONECTADA",
          botAtivo: true,
        },
        {
          instancia: "instancia-a",
          mensagemId: "mensagem-pessoal-1",
          numeroTelefone: "5579999999999",
          texto: "Oi, esta é uma conversa pessoal",
        },
        adapter,
      ),
    ).resolves.toEqual({ estado: "IGNORADO" });

    expect(dependencias.criarEvento).not.toHaveBeenCalled();
    expect(adapter.enviarTexto).not.toHaveBeenCalled();
  });

  it("rejeita a tentativa de combinar mensagem e instância diferentes", async () => {
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };
    await expect(
      processarEventoWhatsApp(
        {
          id: "integracao-a",
          perfilProfissionalId: "perfil-a",
          nomeInstancia: "instancia-a",
          codigoAtivacaoPublico: "codigo_correto",
          estado: "CONECTADA",
          botAtivo: true,
        },
        {
          instancia: "instancia-b",
          mensagemId: "mensagem-1",
          numeroTelefone: "5579999999999",
          texto: "AGENDAJA codigo_correto",
        },
        adapter,
      ),
    ).resolves.toEqual({ estado: "IGNORADO" });
    expect(dependencias.buscarSessao).not.toHaveBeenCalled();
  });

  it("não reaproveita uma sessão expirada sem um novo código", async () => {
    dependencias.buscarSessao.mockResolvedValue({
      id: "sessao-antiga",
      etapa: "MENU_PRINCIPAL",
      dadosTemporarios: null,
      expiraEm: new Date(Date.now() - 1_000),
    });
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    await expect(
      processarEventoWhatsApp(
        {
          id: "integracao-a",
          perfilProfissionalId: "perfil-a",
          nomeInstancia: "instancia-a",
          codigoAtivacaoPublico: "codigo_correto",
          estado: "CONECTADA",
          botAtivo: true,
        },
        {
          instancia: "instancia-a",
          mensagemId: "mensagem-apos-expirar",
          numeroTelefone: "5579999999999",
          texto: "1",
        },
        adapter,
      ),
    ).resolves.toEqual({ estado: "IGNORADO" });
    expect(dependencias.criarEvento).not.toHaveBeenCalled();
    expect(adapter.enviarTexto).not.toHaveBeenCalled();
  });

  it("permite ativação quando o código de ativação está no início ou no meio do texto", async () => {
    dependencias.buscarSessao.mockResolvedValue(null);
    dependencias.criarEvento.mockResolvedValue({ id: "evento-1" });
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    // Mensagem como a gerada pelo atalho da reserva com o código
    const resultado = await processarEventoWhatsApp(
      {
        id: "integracao-a",
        perfilProfissionalId: "perfil-a",
        nomeInstancia: "instancia-a",
        codigoAtivacaoPublico: "codigo_correto",
        estado: "CONECTADA",
        botAtivo: true,
      },
      {
        instancia: "instancia-a",
        mensagemId: "mensagem-com-texto",
        numeroTelefone: "5579999999999",
        texto: "AGENDAJA codigo_correto\nOlá, quero falar sobre minha reserva.",
      },
      adapter,
    ).catch(() => ({ estado: "PROCESSADO_OU_ERRO" }));

    // Não deve ser ignorado!
    expect(resultado).not.toEqual({ estado: "IGNORADO" });
    expect(dependencias.criarEvento).toHaveBeenCalled();
  });

  it("permite ativação por comando explícito como MENU mesmo sem código", async () => {
    dependencias.buscarSessao.mockResolvedValue(null);
    dependencias.criarEvento.mockResolvedValue({ id: "evento-2" });
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    const resultado = await processarEventoWhatsApp(
      {
        id: "integracao-a",
        perfilProfissionalId: "perfil-a",
        nomeInstancia: "instancia-a",
        codigoAtivacaoPublico: "codigo_correto",
        estado: "CONECTADA",
        botAtivo: true,
      },
      {
        instancia: "instancia-a",
        mensagemId: "mensagem-menu",
        numeroTelefone: "5579998750407",
        texto: "MENU",
      },
      adapter,
    ).catch(() => ({ estado: "PROCESSADO_OU_ERRO" }));

    expect(resultado).not.toEqual({ estado: "IGNORADO" });
    expect(dependencias.criarEvento).toHaveBeenCalled();
  });

  it("ignora conversa casual de cliente sem código para não interferir com o profissional", async () => {
    dependencias.buscarSessao.mockResolvedValue(null);
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    const resultado = await processarEventoWhatsApp(
      {
        id: "integracao-a",
        perfilProfissionalId: "perfil-a",
        nomeInstancia: "instancia-a",
        codigoAtivacaoPublico: "codigo_correto",
        estado: "CONECTADA",
        botAtivo: true,
      },
      {
        instancia: "instancia-a",
        mensagemId: "mensagem-casual",
        numeroTelefone: "5579998750407",
        texto: "Olá, Anthoni Dev. Quero falar sobre minha reserva.",
      },
      adapter,
    );

    expect(resultado).toEqual({ estado: "IGNORADO" });
    expect(dependencias.criarEvento).not.toHaveBeenCalled();
  });

  it("ignora texto não reconhecido no menu principal sem disparar mensagem para não poluir conversa", async () => {
    dependencias.buscarSessao.mockResolvedValue({
      id: "sessao-menu",
      etapa: "MENU_PRINCIPAL",
      dadosTemporarios: null,
      atualizadoEm: new Date(),
      expiraEm: new Date(Date.now() + 60_000),
    });
    dependencias.buscarPerfil.mockResolvedValue({
      id: "perfil-a",
      slug: "perfil-a",
      nomePublico: "Anthoni Dev",
      fusoHorario: "America/Maceio",
    });
    dependencias.criarEvento.mockResolvedValue({ id: "evento-casual" });
    dependencias.atualizarEvento.mockResolvedValue({ id: "evento-casual" });

    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    const resultado = await processarEventoWhatsApp(
      {
        id: "integracao-a",
        perfilProfissionalId: "perfil-a",
        nomeInstancia: "instancia-a",
        codigoAtivacaoPublico: "codigo_correto",
        estado: "CONECTADA",
        botAtivo: true,
      },
      {
        instancia: "instancia-a",
        mensagemId: "mensagem-casual-menu",
        numeroTelefone: "5579998750407",
        texto: "Kkkk",
      },
      adapter,
    );

    expect(resultado).toEqual({ estado: "IGNORADO" });
    expect(adapter.enviarTexto).not.toHaveBeenCalled();
    expect(dependencias.atualizarEvento).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "evento-casual" },
        data: expect.objectContaining({ estado: "PROCESSADO" }),
      }),
    );
  });

  it("reabre o menu principal quando o cliente reenvia o código de ativação mesmo se a sessão já estiver ativa", async () => {
    dependencias.buscarSessao.mockResolvedValue({
      id: "sessao-existente",
      etapa: "MENU_PRINCIPAL",
      dadosTemporarios: null,
      atualizadoEm: new Date(),
      expiraEm: new Date(Date.now() + 60_000),
    });
    dependencias.criarEvento.mockResolvedValue({ id: "evento-reativacao" });

    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    const resultado = await processarEventoWhatsApp(
      {
        id: "integracao-a",
        perfilProfissionalId: "perfil-a",
        nomeInstancia: "instancia-a",
        codigoAtivacaoPublico: "codigo_correto",
        estado: "CONECTADA",
        botAtivo: true,
      },
      {
        instancia: "instancia-a",
        mensagemId: "mensagem-reenvio-codigo",
        numeroTelefone: "5579999999999",
        texto: "AGENDAJA codigo_correto",
      },
      adapter,
    ).catch(() => ({ estado: "PROCESSADO_OU_ERRO" }));

    expect(resultado).not.toEqual({ estado: "IGNORADO" });
    expect(dependencias.criarEvento).toHaveBeenCalled();
  });
});

