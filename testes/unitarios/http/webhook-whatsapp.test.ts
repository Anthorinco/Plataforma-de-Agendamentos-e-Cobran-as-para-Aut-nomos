import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  botAtivo: vi.fn(),
  findUnique: vi.fn(),
  processarEvento: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    integracaoWhatsApp: { findUnique: dependencias.findUnique },
  }),
}));
vi.mock("@/modulos/integracoes/whatsapp/configuracao", () => ({
  botWhatsAppEstaHabilitado: dependencias.botAtivo,
}));
vi.mock("@/modulos/integracoes/whatsapp/processar-evento", () => ({
  ErroTemporarioWhatsApp: class extends Error {},
  processarEventoWhatsApp: dependencias.processarEvento,
}));

import { POST } from "@/app/api/webhooks/whatsapp/route";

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
    dependencias.botAtivo.mockReturnValue(true);
    dependencias.findUnique.mockResolvedValue({
      id: "integracao-a",
      perfilProfissionalId: "perfil-a",
      nomeInstancia: "instancia-a",
      codigoAtivacaoPublico: "codigo_123",
      segredoWebhookHash: createHash("sha256").update(segredo).digest("hex"),
      estado: "CONECTADA",
      botAtivo: true,
    });
    dependencias.processarEvento.mockResolvedValue({ estado: "PROCESSADO" });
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
