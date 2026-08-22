import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  buscarSessao: vi.fn(),
  criarEvento: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    sessaoWhatsApp: { findUnique: dependencias.buscarSessao },
    eventoWhatsAppRecebido: { create: dependencias.criarEvento },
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
});
