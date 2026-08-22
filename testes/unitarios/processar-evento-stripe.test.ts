import type Stripe from "stripe";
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
    eventoStripeRecebido: {
      create: dependencias.criarEvento,
      findUnique: dependencias.buscarEvento,
      updateMany: dependencias.reivindicarEvento,
      update: dependencias.atualizarEvento,
    },
  }),
}));
vi.mock("@/compartilhado/stripe", () => ({
  normalizarEventoAssinaturaStripe: dependencias.normalizarEvento,
}));
vi.mock("@/modulos/assinaturas/processar-atualizacao-stripe", () => ({
  processarAtualizacaoAssinaturaStripe: dependencias.atualizarAssinatura,
}));

import { processarEventoStripe } from "@/modulos/assinaturas/processar-evento-stripe";

const evento = {
  id: "evt_123",
  type: "customer.subscription.updated",
  created: 1_787_318_400,
  data: { object: { id: "sub_123" } },
} as Stripe.Event;

function erroDuplicado() {
  return new Prisma.PrismaClientKnownRequestError("duplicado", {
    code: "P2002",
    clientVersion: "7.9.1",
  });
}

describe("caixa de entrada de eventos Stripe", () => {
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

    await expect(processarEventoStripe(evento)).resolves.toBe("REPETIDO");
    expect(dependencias.normalizarEvento).not.toHaveBeenCalled();
    expect(dependencias.atualizarAssinatura).not.toHaveBeenCalled();
  });

  it("retoma um evento que falhou sem guardar o payload completo", async () => {
    dependencias.criarEvento.mockRejectedValue(erroDuplicado());
    dependencias.buscarEvento.mockResolvedValue({
      estado: "FALHOU",
      bloqueadoAte: null,
    });
    dependencias.normalizarEvento.mockResolvedValue(null);

    await expect(processarEventoStripe(evento)).resolves.toBe("IGNORADO");
    expect(dependencias.reivindicarEvento).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ estado: "PROCESSANDO" }),
      }),
    );
    expect(dependencias.atualizarEvento).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "evt_123" },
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

    await expect(processarEventoStripe(evento)).resolves.toBe(
      "EM_PROCESSAMENTO",
    );
    expect(dependencias.normalizarEvento).not.toHaveBeenCalled();
  });
});
