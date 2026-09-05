import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  botAtivo: vi.fn(),
  reivindicar: vi.fn(),
  buscar: vi.fn(),
  atualizar: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    entregaMensagemWhatsApp: {
      updateMany: dependencias.reivindicar,
      findUnique: dependencias.buscar,
      update: dependencias.atualizar,
    },
  }),
}));
vi.mock("@/modulos/integracoes/whatsapp/configuracao", () => ({
  botWhatsAppEstaHabilitado: dependencias.botAtivo,
}));

import { entregarMensagemWhatsApp } from "@/modulos/integracoes/whatsapp/entregar-mensagem";

describe("caixa de saída do WhatsApp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dependencias.botAtivo.mockReturnValue(true);
    dependencias.reivindicar.mockResolvedValue({ count: 1 });
    dependencias.atualizar.mockResolvedValue({});
    dependencias.buscar.mockResolvedValue({
      id: "entrega-1",
      tentativas: 1,
      numeroTelefone: "5579999999999",
      texto: "Resposta segura",
      integracaoWhatsApp: {
        estado: "CONECTADA",
        botAtivo: true,
        nomeInstancia: "instancia-1",
      },
    });
  });

  it("registra a falha e agenda uma repetição limitada", async () => {
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn().mockRejectedValue(new Error("indisponível")),
    };

    await expect(
      entregarMensagemWhatsApp(
        "entrega-1",
        adapter,
        new Date("2026-08-21T12:00:00.000Z"),
      ),
    ).resolves.toBe("ADIADA");
    expect(dependencias.atualizar).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          estado: "FALHOU",
          erroCodigo: "WHATSAPP_ENVIO_FALHOU",
          proximaTentativaEm: new Date("2026-08-21T12:01:00.000Z"),
        }),
      }),
    );
  });

  it("não repete uma entrega que já foi confirmada", async () => {
    dependencias.reivindicar.mockResolvedValue({ count: 0 });
    dependencias.buscar.mockResolvedValue({ estado: "ENVIADA", tentativas: 1 });
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    await expect(entregarMensagemWhatsApp("entrega-1", adapter)).resolves.toBe(
      "ENVIADA",
    );
    expect(adapter.enviarTexto).not.toHaveBeenCalled();
  });

  it("mantém as saídas paradas durante o rollback global", async () => {
    dependencias.botAtivo.mockReturnValue(false);
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(),
    };

    await expect(entregarMensagemWhatsApp("entrega-1", adapter)).resolves.toBe(
      "ADIADA",
    );
    expect(dependencias.reivindicar).not.toHaveBeenCalled();
  });

  it("tolera pequenos desvios de relógio ao reivindicar a entrega imediata", async () => {
    const adapter = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn().mockResolvedValue({ identificadorExterno: "ext-1" }),
    };

    await expect(
      entregarMensagemWhatsApp(
        "entrega-1",
        adapter,
        new Date("2026-08-21T12:00:00.000Z"),
      ),
    ).resolves.toBe("ENVIADA");

    expect(dependencias.reivindicar).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          proximaTentativaEm: { lte: new Date("2026-08-21T12:00:10.000Z") },
        }),
      }),
    );
  });
});
