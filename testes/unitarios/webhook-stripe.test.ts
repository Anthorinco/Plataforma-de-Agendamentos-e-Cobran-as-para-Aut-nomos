import { beforeEach, describe, expect, it, vi } from "vitest";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

const dependencias = vi.hoisted(() => ({
  construirEventoStripe: vi.fn(),
  processarEventoStripe: vi.fn(),
}));

vi.mock("@/compartilhado/stripe", () => ({
  construirEventoStripe: dependencias.construirEventoStripe,
}));

vi.mock("@/modulos/assinaturas/processar-evento-stripe", () => ({
  processarEventoStripe: dependencias.processarEventoStripe,
}));

import { POST } from "@/app/api/webhooks/stripe/route";

describe("webhook do Stripe", () => {
  beforeEach(() => vi.resetAllMocks());

  it("valida a assinatura e processa um evento reconhecido", async () => {
    const evento = { id: "evt_123" };
    dependencias.construirEventoStripe.mockReturnValue(evento);
    dependencias.processarEventoStripe.mockResolvedValue("PROCESSADO");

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

  it("pede repetição quando o mesmo evento ainda está em processamento", async () => {
    dependencias.construirEventoStripe.mockReturnValue({ id: "evt_concorrente" });
    dependencias.processarEventoStripe.mockResolvedValue("EM_PROCESSAMENTO");

    const resposta = await POST(
      new Request("http://localhost/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "t=123,v1=assinatura" },
        body: "{}",
      }),
    );

    expect(resposta.status).toBe(503);
  });

  it("recusa corpo maior que 256 KB antes de verificar a assinatura", async () => {
    const resposta = await POST(
      new Request("http://localhost/api/webhooks/stripe", {
        method: "POST",
        headers: { "content-length": String(300_000) },
        body: "{}",
      }),
    );

    expect(resposta.status).toBe(413);
    expect(dependencias.construirEventoStripe).not.toHaveBeenCalled();
  });
});
