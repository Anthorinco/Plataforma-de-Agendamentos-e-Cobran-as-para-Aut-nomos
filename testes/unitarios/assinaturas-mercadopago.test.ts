import type { Prisma } from "@/gerado/prisma/client";
import { describe, expect, it, vi } from "vitest";

import { mapearEstadoMercadoPago } from "@/compartilhado/mercadopago";
import { processarAtualizacaoAssinaturaMercadoPago } from "@/modulos/assinaturas/processar-atualizacao-mercadopago";

describe("eventos de assinatura do Mercado Pago", () => {
  it("mapeia os status externos do Mercado Pago para os estados do SaaS", () => {
    expect(mapearEstadoMercadoPago("authorized")).toBe("ATIVA");
    expect(mapearEstadoMercadoPago("paused")).toBe("PAGAMENTO_ATRASADO");
    expect(mapearEstadoMercadoPago("pending")).toBeNull();
    expect(mapearEstadoMercadoPago("canceled")).toBe("INATIVA");
    expect(mapearEstadoMercadoPago("cancelled")).toBe("INATIVA");
    expect(mapearEstadoMercadoPago("unknown_status")).toBeNull();
  });

  it("aplica a atualização pelo identificador disponível de forma idempotente", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirst = vi.fn().mockResolvedValue({ id: "assinatura-1", perfilProfissionalId: "perfil-1", estado: "TESTE_ATIVO", mercadoPagoPreapprovalId: "preapproval_123", fimPeriodoAtual: null });
    const banco = {
      assinatura: { findFirst, updateMany },
    } as unknown as Pick<Prisma.TransactionClient, "assinatura">;

    const aplicada = await processarAtualizacaoAssinaturaMercadoPago(
      {
        eventoId: "evt_mp_123",
        eventoCriadoEm: new Date("2026-08-15T12:00:00.000Z"),
        perfilProfissionalId: "perfil-1",
        mercadoPagoPayerId: "payer_123",
        mercadoPagoPreapprovalId: "preapproval_123",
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
          { mercadoPagoPreapprovalId: "preapproval_123" },
        ],
      },
      select: { id: true, perfilProfissionalId: true, estado: true, mercadoPagoPreapprovalId: true, fimPeriodoAtual: true },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: "assinatura-1",
        OR: [{ mercadoPagoPreapprovalId: null }, { mercadoPagoPreapprovalId: "preapproval_123" }],
        NOT: { ultimoEventoMercadoPagoId: "evt_mp_123" },
        AND: [{ OR: [
          { ultimoEventoMercadoPagoCriadoEm: null },
          {
            ultimoEventoMercadoPagoCriadoEm: {
              lte: new Date("2026-08-15T12:00:00.000Z"),
            },
          },
        ] }],
      },
      data: {
        mercadoPagoPayerId: "payer_123",
        mercadoPagoPreapprovalId: "preapproval_123",
        estado: "ATIVA",
        fimPeriodoAtual: new Date("2026-09-15T00:00:00.000Z"),
        ultimoEventoMercadoPagoId: "evt_mp_123",
        ultimoEventoMercadoPagoCriadoEm: new Date("2026-08-15T12:00:00.000Z"),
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
      processarAtualizacaoAssinaturaMercadoPago(
        {
          eventoId: "evt_antigo",
          eventoCriadoEm: new Date("2026-08-14T12:00:00.000Z"),
          perfilProfissionalId: null,
          mercadoPagoPayerId: "payer_123",
          mercadoPagoPreapprovalId: "preapproval_123",
          estado: "INATIVA",
          fimPeriodoAtual: null,
        },
        banco,
      ),
    ).resolves.toBe(false);
  });
});
