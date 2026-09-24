import { Prisma } from "@/gerado/prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  criarEvento: vi.fn(),
  buscarEvento: vi.fn(),
  reivindicarEvento: vi.fn(),
  atualizarEvento: vi.fn(),
  normalizarEvento: vi.fn(),
  atualizarAssinatura: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    eventoMercadoPagoRecebido: {
      create: dependencias.criarEvento,
      findUnique: dependencias.buscarEvento,
      updateMany: dependencias.reivindicarEvento,
      update: dependencias.atualizarEvento,
    },
  }),
}));
vi.mock("@/compartilhado/mercadopago", () => ({
  normalizarEventoAssinaturaMercadoPago: dependencias.normalizarEvento,
}));
vi.mock("@/modulos/assinaturas/processar-atualizacao-mercadopago", () => ({
  processarAtualizacaoAssinaturaMercadoPago: dependencias.atualizarAssinatura,
}));

import {
  processarEventoMercadoPago,
  type EventoMercadoPagoPayload,
} from "@/modulos/assinaturas/processar-evento-mercadopago";

const evento: EventoMercadoPagoPayload = {
  id: "evt_mp_123",
  type: "subscription_preapproval",
  action: "updated",
  date_created: "2026-09-23T19:00:00.000Z",
  data: { id: "preapproval_123" },
};

function erroDuplicado() {
  return new Prisma.PrismaClientKnownRequestError("duplicado", {
    code: "P2002",
    clientVersion: "7.9.1",
  });
}

describe("caixa de entrada de eventos do Mercado Pago", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dependencias.atualizarEvento.mockResolvedValue({});
    dependencias.reivindicarEvento.mockResolvedValue({ count: 1 });
    dependencias.atualizarAssinatura.mockResolvedValue(true);
  });

  it("responde ao replay sem aplicar a assinatura novamente", async () => {
    dependencias.criarEvento.mockRejectedValue(erroDuplicado());
    dependencias.buscarEvento.mockResolvedValue({
      estado: "PROCESSADO",
      bloqueadoAte: null,
    });

    await expect(processarEventoMercadoPago(evento)).resolves.toBe("REPETIDO");
    expect(dependencias.normalizarEvento).not.toHaveBeenCalled();
    expect(dependencias.atualizarAssinatura).not.toHaveBeenCalled();
  });

  it("retoma um evento que falhou", async () => {
    dependencias.criarEvento.mockRejectedValue(erroDuplicado());
    dependencias.buscarEvento.mockResolvedValue({
      estado: "FALHOU",
      bloqueadoAte: null,
    });
    dependencias.normalizarEvento.mockResolvedValue(null);

    await expect(processarEventoMercadoPago(evento)).resolves.toBe("IGNORADO");
    expect(dependencias.reivindicarEvento).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ estado: "PROCESSANDO" }),
      }),
    );
    expect(dependencias.atualizarEvento).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "evt_mp_123" },
        data: expect.objectContaining({ estado: "IGNORADO" }),
      }),
    );
  });

  it("responde 503 enquanto outra execução ainda possui o bloqueio", async () => {
    dependencias.criarEvento.mockRejectedValue(erroDuplicado());
    dependencias.buscarEvento.mockResolvedValue({
      estado: "PROCESSANDO",
      bloqueadoAte: new Date(Date.now() + 60_000),
    });

    await expect(processarEventoMercadoPago(evento)).resolves.toBe(
      "EM_PROCESSAMENTO",
    );
    expect(dependencias.normalizarEvento).not.toHaveBeenCalled();
  });
});
