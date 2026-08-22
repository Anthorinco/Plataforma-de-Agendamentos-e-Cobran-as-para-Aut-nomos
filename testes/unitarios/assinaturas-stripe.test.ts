import type { Prisma } from "@/gerado/prisma/client";
import { describe, expect, it, vi } from "vitest";

import { mapearEstadoAssinaturaStripe } from "@/compartilhado/stripe";
import { processarAtualizacaoAssinaturaStripe } from "@/modulos/assinaturas/processar-atualizacao-stripe";

describe("eventos de assinatura do Stripe", () => {
  it("mapeia os estados externos para os estados do SaaS", () => {
    expect(mapearEstadoAssinaturaStripe("active", false)).toBe("ATIVA");
    expect(mapearEstadoAssinaturaStripe("active", true)).toBe(
      "CANCELAMENTO_AGENDADO",
    );
    expect(mapearEstadoAssinaturaStripe("past_due", false)).toBe(
      "PAGAMENTO_ATRASADO",
    );
    expect(mapearEstadoAssinaturaStripe("canceled", false)).toBe("INATIVA");
    expect(mapearEstadoAssinaturaStripe("incomplete", false)).toBeNull();
  });

  it("aplica a atualização pelo identificador disponível de forma idempotente", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirst = vi.fn().mockResolvedValue({ id: "assinatura-1" });
    const banco = {
      assinatura: { findFirst, updateMany },
    } as unknown as Pick<Prisma.TransactionClient, "assinatura">;

    const aplicada = await processarAtualizacaoAssinaturaStripe(
      {
        eventoId: "evt_123",
        eventoCriadoEm: new Date("2026-08-15T12:00:00.000Z"),
        perfilProfissionalId: "perfil-1",
        stripeCustomerId: "cus_123",
        stripeSubscriptionId: "sub_123",
        estado: "ATIVA",
        fimPeriodoAtual: new Date("2026-09-15T00:00:00.000Z"),
      },
      banco,
    );

    expect(aplicada).toBe(true);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { perfilProfissionalId: "perfil-1" },
          { stripeSubscriptionId: "sub_123" },
          { stripeCustomerId: "cus_123" },
        ],
      },
      select: { id: true },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: "assinatura-1",
        NOT: { ultimoEventoStripeId: "evt_123" },
        OR: [
          { ultimoEventoStripeCriadoEm: null },
          {
            ultimoEventoStripeCriadoEm: {
              lte: new Date("2026-08-15T12:00:00.000Z"),
            },
          },
        ],
      },
      data: {
        stripeCustomerId: "cus_123",
        stripeSubscriptionId: "sub_123",
        estado: "ATIVA",
        fimPeriodoAtual: new Date("2026-09-15T00:00:00.000Z"),
        ultimoEventoStripeId: "evt_123",
        ultimoEventoStripeCriadoEm: new Date("2026-08-15T12:00:00.000Z"),
      },
    });
  });

  it("ignora replay ou evento mais antigo quando a atualização condicional perde", async () => {
    const banco = {
      assinatura: {
        findFirst: vi.fn().mockResolvedValue({ id: "assinatura-1" }),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    } as unknown as Pick<Prisma.TransactionClient, "assinatura">;

    await expect(
      processarAtualizacaoAssinaturaStripe(
        {
          eventoId: "evt_antigo",
          eventoCriadoEm: new Date("2026-08-14T12:00:00.000Z"),
          perfilProfissionalId: null,
          stripeCustomerId: "cus_123",
          stripeSubscriptionId: "sub_123",
          estado: "INATIVA",
          fimPeriodoAtual: null,
        },
        banco,
      ),
    ).resolves.toBe(false);
  });
});
