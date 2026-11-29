import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  botAtivo: vi.fn(),
  findUnique: vi.fn(),
  findMany: vi.fn(),
  updateMany: vi.fn(),
  processarEvento: vi.fn(),
  obterEstado: vi.fn(),
  listarEstadosInstancias: vi.fn(),
  contextoBanco: vi.fn(),
}));

vi.mock("@/compartilhado/contexto-banco", async (importar) => ({
  ...await importar<typeof import("@/compartilhado/contexto-banco")>(),
  contextoBanco: dependencias.contextoBanco,
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    integracaoWhatsApp: {
      findUnique: dependencias.findUnique,
      findMany: dependencias.findMany,
      updateMany: dependencias.updateMany,
    },
  }),
}));
vi.mock("@/modulos/integracoes/whatsapp/configuracao", () => ({
  botWhatsAppEstaHabilitado: dependencias.botAtivo,
}));
vi.mock("@/modulos/integracoes/whatsapp/processar-evento", () => ({
  processarEventoWhatsApp: dependencias.processarEvento,
}));
vi.mock("@/modulos/integracoes/whatsapp/cliente-evolution", () => ({
  clienteEvolution: {
    obterEstado: dependencias.obterEstado,
    listarEstadosInstancias: dependencias.listarEstadosInstancias,
  },
}));

import { POST } from "@/app/api/webhooks/whatsapp/route";
import { reconciliarConexoesWhatsApp } from "@/modulos/integracoes/whatsapp/reconciliar-conexao";

const segredo = "segredo_webhook_12345678901234567890";
const corpo = {
  event: "messages.upsert",
  instance: "instancia-a",
  data: {
    key: {
      remoteJid: "5579999999999@s.whatsapp.net",
      fromMe: false,
      id: "msg-1",
    },
    message: { conversation: "AGENDAJA codigo_123" },
  },
};
const corpoFechamento = {
  event: "connection.update",
  instance: "instancia-a",
  data: { state: "close", statusReason: 401 },
};
const fechamento = JSON.stringify(corpoFechamento);
const atualizadoEm = new Date("2026-11-28T12:00:00Z");
const integracaoConectada = {
  id: "integracao-a",
  perfilProfissionalId: "perfil-a",
  nomeInstancia: "instancia-a",
  codigoAtivacaoPublico: "codigo_123",
  segredoWebhookHash: createHash("sha256").update(segredo).digest("hex"),
  estado: "CONECTADA",
  botAtivo: true,
  atualizadoEm,
};

function requisicao(
  payload: string = JSON.stringify(corpo),
  authorization: string | null = `Bearer ${segredo}`,
) {
  const headers = new Headers({ "content-type": "application/json" });
  if (authorization) headers.set("authorization", authorization);
  return new Request("https://app.exemplo.com/api/webhooks/whatsapp", {
    method: "POST",
    headers,
    body: payload,
  });
}

describe("webhook WhatsApp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dependencias.botAtivo.mockReturnValue(true);
    dependencias.findUnique.mockResolvedValue(integracaoConectada);
    dependencias.processarEvento.mockResolvedValue({ estado: "PROCESSADO" });
    dependencias.obterEstado.mockResolvedValue({ estado: "close" });
    dependencias.updateMany.mockResolvedValue({ count: 1 });
  });

  it("mantém o bot indisponível quando a chave global está desligada", async () => {
    dependencias.botAtivo.mockReturnValue(false);
    expect((await POST(requisicao())).status).toBe(503);
    expect(dependencias.findUnique).not.toHaveBeenCalled();
  });

  it("diferencia segredo ausente de segredo incorreto", async () => {
    expect((await POST(requisicao(undefined, null))).status).toBe(401);
    expect((await POST(requisicao(undefined, `Bearer ${"x".repeat(40)}`))).status).toBe(403);
    expect(dependencias.processarEvento).not.toHaveBeenCalled();
  });

  it("rejeita JSON malformado, evento inválido e corpo grande", async () => {
    expect((await POST(requisicao("{"))).status).toBe(400);
    expect((await POST(requisicao(JSON.stringify({ event: "outro" })))).status).toBe(422);
    expect((await POST(requisicao(JSON.stringify({ ...corpo, lixo: "x".repeat(300_000) })))).status).toBe(413);
  });

  it("processa a instância autenticada sem procurar outro profissional", async () => {
    const resposta = await POST(requisicao());
    expect(resposta.status).toBe(200);
    expect(dependencias.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { nomeInstancia: "instancia-a" } }),
    );
    expect(dependencias.processarEvento).toHaveBeenCalledTimes(1);
  });

  it("confirma a desconexão autenticada na Evolution e pausa o bot", async () => {
    expect((await POST(requisicao(fechamento, `Bearer ${"x".repeat(40)}`))).status).toBe(403);
    expect(dependencias.obterEstado).not.toHaveBeenCalled();

    const resposta = await POST(requisicao(fechamento));
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ estado: "desconectada" });
    expect(dependencias.obterEstado).toHaveBeenCalledWith("instancia-a");
    expect(dependencias.updateMany).toHaveBeenCalledWith({
      where: { id: "integracao-a", estado: "CONECTADA", atualizadoEm },
      data: expect.objectContaining({ estado: "DESCONECTADA", botAtivo: false }),
    });
    expect(dependencias.processarEvento).not.toHaveBeenCalled();
  });

  it.each(["cron", "webhook"])("invalida um fechamento antigo do %s quando outra consulta confirma a reconexão", async (origem) => {
    let registro = { ...integracaoConectada };
    dependencias.findMany.mockResolvedValueOnce([registro]);
    dependencias.updateMany.mockImplementation(async ({ where, data }) => {
      if (where.atualizadoEm.getTime() !== registro.atualizadoEm.getTime()) return { count: 0 };
      registro = { ...registro, ...data, botAtivo: data.botAtivo ?? registro.botAtivo };
      return { count: 1 };
    });
    if (origem === "cron") {
      dependencias.obterEstado.mockResolvedValueOnce({ estado: "open" });
      dependencias.listarEstadosInstancias.mockImplementationOnce(async () => {
        const resposta = await POST(requisicao(JSON.stringify({ ...corpoFechamento, data: { state: "open" } })));
        expect(await resposta.json()).toEqual({ estado: "ignorado" });
        return new Map([["instancia-a", "close"]]);
      });
      await reconciliarConexoesWhatsApp();
    } else {
      dependencias.listarEstadosInstancias.mockResolvedValueOnce(new Map([["instancia-a", "open"]]));
      dependencias.obterEstado.mockImplementationOnce(async () => {
        await reconciliarConexoesWhatsApp();
        return { estado: "close" };
      });
      expect((await POST(requisicao(fechamento))).status).toBe(503);
    }

    expect(dependencias.updateMany).toHaveBeenCalledTimes(2);
    expect(registro.estado).toBe("CONECTADA");
    expect(registro.botAtivo).toBe(true);
  });

  it("pede nova tentativa se a consulta falhar ou a integração mudar durante a gravação", async () => {
    dependencias.obterEstado.mockRejectedValueOnce(new Error("indisponível"));
    expect((await POST(requisicao(fechamento))).status).toBe(503);
    expect(dependencias.updateMany).not.toHaveBeenCalled();

    dependencias.updateMany.mockResolvedValueOnce({ count: 0 });
    expect((await POST(requisicao(fechamento))).status).toBe(503);
  });

  it("restaura conexão confirmada e mantém o bot pausado", async () => {
    dependencias.findUnique.mockResolvedValueOnce({
      ...integracaoConectada,
      estado: "DESCONECTADA",
      botAtivo: false,
    });
    dependencias.obterEstado.mockResolvedValueOnce({ estado: "open" });
    const resposta = await POST(requisicao(JSON.stringify({ ...corpoFechamento, data: { state: "open" } })));

    expect(await resposta.json()).toEqual({ estado: "conectada" });
    expect(dependencias.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ estado: "CONECTADA", botAtivo: false }),
    }));
  });

  it("corrige os estados legados no cron e inclui os perfis alterados no índice do shard", async () => {
    const perfis = new Set<string>();
    dependencias.contextoBanco.mockReturnValueOnce({ perfis }).mockReturnValueOnce({ perfis });
    dependencias.findMany.mockResolvedValue([
      { id: "integracao-a", perfilProfissionalId: "perfil-a", nomeInstancia: "instancia-a", estado: "CONECTADA", atualizadoEm },
      { id: "integracao-b", perfilProfissionalId: "perfil-b", nomeInstancia: "instancia-b", estado: "DESCONECTADA", atualizadoEm },
      { id: "integracao-c", perfilProfissionalId: "perfil-c", nomeInstancia: "instancia-c", estado: "CONECTADA", atualizadoEm },
    ]);
    dependencias.listarEstadosInstancias.mockResolvedValue(new Map([["instancia-a", "close"], ["instancia-b", "open"]]));

    await reconciliarConexoesWhatsApp();

    expect(dependencias.updateMany).toHaveBeenCalledTimes(2);
    expect(dependencias.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: "integracao-a", estado: "CONECTADA", atualizadoEm },
      data: expect.objectContaining({ estado: "DESCONECTADA", botAtivo: false }),
    });
    expect(dependencias.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: "integracao-b", estado: "DESCONECTADA", atualizadoEm },
      data: expect.objectContaining({ estado: "CONECTADA", botAtivo: false }),
    });
    expect(perfis).toEqual(new Set(["perfil-a", "perfil-b"]));
  });

  it("confirma evento repetido e pede nova tentativa em falha temporária", async () => {
    dependencias.processarEvento.mockResolvedValueOnce({ estado: "REPETIDO" });
    expect((await POST(requisicao())).status).toBe(200);

    dependencias.processarEvento.mockRejectedValueOnce(new Error("temporário"));
    expect((await POST(requisicao())).status).toBe(503);
  });

  it("não expõe handler GET, confirmando que Meta Cloud API não se aplica a este endpoint", async () => {
    const moduloRota = await import("@/app/api/webhooks/whatsapp/route");
    expect((moduloRota as Record<string, unknown>).GET).toBeUndefined();
    expect(moduloRota.POST).toBeDefined();
  });
});
