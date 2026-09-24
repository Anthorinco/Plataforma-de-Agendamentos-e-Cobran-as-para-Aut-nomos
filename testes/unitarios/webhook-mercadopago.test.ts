import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  validarAssinatura: vi.fn(),
  processarEventoMercadoPago: vi.fn(),
}));

vi.mock("@/compartilhado/mercadopago", () => ({
  validarAssinaturaWebhookMercadoPago: dependencias.validarAssinatura,
}));

vi.mock("@/modulos/assinaturas/processar-evento-mercadopago", () => ({
  processarEventoMercadoPago: dependencias.processarEventoMercadoPago,
}));

import { POST } from "@/app/api/webhooks/mercadopago/route";

describe("webhook do Mercado Pago", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "whsec_mp_teste_123");
  });

  it("valida a assinatura e processa um evento reconhecido", async () => {
    dependencias.validarAssinatura.mockReturnValue(true);
    dependencias.processarEventoMercadoPago.mockResolvedValue("PROCESSADO");

    const payload = JSON.stringify({
      id: 123456,
      type: "subscription_preapproval",
      data: { id: "preapproval_123" },
    });

    const resposta = await POST(
      new Request("http://localhost/api/webhooks/mercadopago", {
        method: "POST",
        headers: {
          "x-signature": "ts=123,v1=assinatura_valida",
          "x-request-id": "req-123",
        },
        body: payload,
      }),
    );

    expect(resposta.status).toBe(200);
    await expect(resposta.json()).resolves.toEqual({
      recebido: true,
      processado: true,
    });
    expect(dependencias.validarAssinatura).toHaveBeenCalledWith({
      xSignature: "ts=123,v1=assinatura_valida",
      xRequestId: "req-123",
      dataId: "preapproval_123",
      secret: "whsec_mp_teste_123",
    });
    expect(dependencias.processarEventoMercadoPago).toHaveBeenCalledWith(
      JSON.parse(payload),
    );
  });

  it("recusa uma assinatura criptográfica inválida", async () => {
    dependencias.validarAssinatura.mockReturnValue(false);

    const resposta = await POST(
      new Request("http://localhost/api/webhooks/mercadopago", {
        method: "POST",
        headers: { "x-signature": "ts=123,v1=invalida" },
        body: JSON.stringify({ id: "123", data: { id: "preapp_1" } }),
      }),
    );

    expect(resposta.status).toBe(400);
    expect(dependencias.processarEventoMercadoPago).not.toHaveBeenCalled();
  });

  it("pede repetição quando o mesmo evento ainda está em processamento", async () => {
    dependencias.validarAssinatura.mockReturnValue(true);
    dependencias.processarEventoMercadoPago.mockResolvedValue("EM_PROCESSAMENTO");

    const resposta = await POST(
      new Request("http://localhost/api/webhooks/mercadopago", {
        method: "POST",
        headers: { "x-signature": "ts=123,v1=valida" },
        body: JSON.stringify({ id: "evt_concorrente", type: "subscription_preapproval", data: { id: "preapp_1" } }),
      }),
    );

    expect(resposta.status).toBe(503);
  });

  it("recusa corpo maior que 256 KB antes de verificar a assinatura", async () => {
    const resposta = await POST(
      new Request("http://localhost/api/webhooks/mercadopago", {
        method: "POST",
        headers: { "content-length": String(300_000) },
        body: "{}",
      }),
    );

    expect(resposta.status).toBe(413);
    expect(dependencias.validarAssinatura).not.toHaveBeenCalled();
  });
});
