import { describe, expect, it, vi } from "vitest";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

const dependencias = vi.hoisted(() => ({
  construirEventoStripe: vi.fn(),
  normalizarEventoAssinaturaStripe: vi.fn(),
  processarAtualizacaoAssinaturaStripe: vi.fn(),
}));

vi.mock("@/compartilhado/stripe", () => ({
  construirEventoStripe: dependencias.construirEventoStripe,
  normalizarEventoAssinaturaStripe:
    dependencias.normalizarEventoAssinaturaStripe,
}));

vi.mock("@/modulos/assinaturas/processar-atualizacao-stripe", () => ({
  processarAtualizacaoAssinaturaStripe:
    dependencias.processarAtualizacaoAssinaturaStripe,
}));

import { POST } from "@/app/api/webhooks/stripe/route";

describe("webhook do Stripe", () => {
  it("valida a assinatura e processa um evento reconhecido", async () => {
    const evento = { id: "evt_123" };
    const atualizacao = { eventoId: "evt_123" };
    dependencias.construirEventoStripe.mockReturnValue(evento);
    dependencias.normalizarEventoAssinaturaStripe.mockResolvedValue(atualizacao);
    dependencias.processarAtualizacaoAssinaturaStripe.mockResolvedValue(true);

    const resposta = await POST(
      new Request("http://localhost/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "t=123,v1=assinatura" },
        body: "{\"id\":\"evt_123\"}",
      }),
    );

    expect(resposta.status).toBe(200);
    await expect(resposta.json()).resolves.toEqual({
      recebido: true,
      processado: true,
    });
    expect(dependencias.construirEventoStripe).toHaveBeenCalledWith(
      "{\"id\":\"evt_123\"}",
      "t=123,v1=assinatura",
    );
  });

  it("recusa uma assinatura criptográfica inválida", async () => {
    dependencias.construirEventoStripe.mockImplementation(() => {
      throw new ErroAplicacao("DADOS_INVALIDOS", "Assinatura inválida.");
    });

    const resposta = await POST(
      new Request("http://localhost/api/webhooks/stripe", {
        method: "POST",
        body: "{}",
      }),
    );

    expect(resposta.status).toBe(400);
  });
});
