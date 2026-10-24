import { createHmac } from "node:crypto";
import type { Prisma } from "@/gerado/prisma/client";
import { describe, expect, it, vi } from "vitest";

import {
  mapearEstadoMercadoPago,
  validarAssinaturaWebhookMercadoPago,
} from "@/compartilhado/mercadopago";
import { PLANO_ANUAL, PLANO_MENSAL } from "@/modulos/assinaturas/plano";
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
      eventoMercadoPagoRecebido: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
    } as unknown as Pick<Prisma.TransactionClient, "assinatura" | "eventoMercadoPagoRecebido">;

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
      select: {
        id: true,
        perfilProfissionalId: true,
        estado: true,
        mercadoPagoPreapprovalId: true,
        fimPeriodoAtual: true,
        fimTeste: true,
        ultimoEventoMercadoPagoId: true,
      },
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
    } as unknown as Pick<Prisma.TransactionClient, "assinatura" | "eventoMercadoPagoRecebido">;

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

  it("rejeita assinatura de webhook com timestamp fora da tolerância (ataque de replay)", () => {
    const secret = "whsec_teste_segredo_12345678901234567890";
    const agora = new Date("2026-09-25T12:00:00Z");
    const tsExpirado = Math.floor(new Date("2026-09-25T11:50:00Z").getTime() / 1000); // 10 min atras
    const requestId = "req-123";
    const dataId = "preapp_123";
    const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${tsExpirado};`;
    const v1 = createHmac("sha256", secret).update(manifest).digest("hex");

    const valido = validarAssinaturaWebhookMercadoPago({
      xSignature: `ts=${tsExpirado},v1=${v1}`,
      xRequestId: requestId,
      dataId,
      secret,
      toleranciaSegundos: 300,
      agora,
    });

    expect(valido).toBe(false);
  });

  it("aceita assinatura de webhook válida dentro da tolerância de tempo", () => {
    const secret = "whsec_teste_segredo_12345678901234567890";
    const agora = new Date("2026-09-25T12:00:00Z");
    const tsValido = Math.floor(new Date("2026-09-25T11:59:00Z").getTime() / 1000); // 1 min atras
    const requestId = "req-456";
    const dataId = "preapp_456";
    const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${tsValido};`;
    const v1 = createHmac("sha256", secret).update(manifest).digest("hex");

    const valido = validarAssinaturaWebhookMercadoPago({
      xSignature: `ts=${tsValido},v1=${v1}`,
      xRequestId: requestId,
      dataId,
      secret,
      toleranciaSegundos: 300,
      agora,
    });

    expect(valido).toBe(true);
  });

  it("aplica ativação e extensão de período via Pix (+30 dias) para conta sem cartão", async () => {
    const agora = new Date("2026-09-25T12:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(agora);

    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirst = vi.fn().mockResolvedValue({
      id: "assinatura-pix-1",
      perfilProfissionalId: "perfil-pix-1",
      estado: "TESTE_ATIVO",
      mercadoPagoPreapprovalId: null,
      fimPeriodoAtual: null,
    });
    const banco = {
      assinatura: { findFirst, updateMany },
      eventoMercadoPagoRecebido: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
    } as unknown as Pick<Prisma.TransactionClient, "assinatura" | "eventoMercadoPagoRecebido">;

    const aplicada = await processarAtualizacaoAssinaturaMercadoPago(
      {
        eventoId: "evt_pix_123",
        eventoCriadoEm: agora,
        perfilProfissionalId: "perfil-pix-1",
        mercadoPagoPayerId: "payer_pix_1",
        mercadoPagoPreapprovalId: null,
        estado: "ATIVA",
        fimPeriodoAtual: null,
        pagamentoPixId: "pix-teste",
        valorFaturaCentavos: PLANO_MENSAL.precoCentavos,
        moedaFatura: "BRL",
        diasAdicionaisPix: 30,
        metodoPagamento: "pix",
      },
      banco,
    );

    expect(aplicada).toBe(true);
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: "assinatura-pix-1",
        NOT: { ultimoEventoMercadoPagoId: "evt_pix_123" },
        AND: [{ OR: [
          { ultimoEventoMercadoPagoCriadoEm: null },
          { ultimoEventoMercadoPagoCriadoEm: { lte: agora } },
        ] }],
      },
      data: {
        mercadoPagoPayerId: "payer_pix_1",
        mercadoPagoPreapprovalId: null,
        estado: "ATIVA",
        fimPeriodoAtual: new Date("2026-10-25T12:00:00.000Z"),
        ultimoEventoMercadoPagoId: "evt_pix_123",
        ultimoEventoMercadoPagoCriadoEm: agora,
      },
    });

    vi.useRealTimers();
  });

  it("adiciona +30 dias a partir do período atual se este ainda for futuro", async () => {
    const agora = new Date("2026-09-25T12:00:00.000Z");
    const periodoAtualFuturo = new Date("2026-10-10T12:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(agora);

    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirst = vi.fn().mockResolvedValue({
      id: "assinatura-pix-2",
      perfilProfissionalId: "perfil-pix-2",
      estado: "ATIVA",
      mercadoPagoPreapprovalId: null,
      fimPeriodoAtual: periodoAtualFuturo,
    });
    const banco = {
      assinatura: { findFirst, updateMany },
      eventoMercadoPagoRecebido: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
    } as unknown as Pick<Prisma.TransactionClient, "assinatura" | "eventoMercadoPagoRecebido">;

    const aplicada = await processarAtualizacaoAssinaturaMercadoPago(
      {
        eventoId: "evt_pix_456",
        eventoCriadoEm: agora,
        perfilProfissionalId: "perfil-pix-2",
        mercadoPagoPayerId: "payer_pix_2",
        mercadoPagoPreapprovalId: null,
        estado: "ATIVA",
        fimPeriodoAtual: null,
        pagamentoPixId: "pix-teste",
        valorFaturaCentavos: PLANO_MENSAL.precoCentavos,
        moedaFatura: "BRL",
        diasAdicionaisPix: 30,
        metodoPagamento: "pix",
      },
      banco,
    );

    expect(aplicada).toBe(true);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          // 2026-10-10 + 30 dias = 2026-11-09
          fimPeriodoAtual: new Date("2026-11-09T12:00:00.000Z"),
        }),
      }),
    );

    vi.useRealTimers();
  });

  it("preserva dias de teste gratuito somando +30 dias a partir do fimTeste para plano mensal Pix", async () => {
    const agora = new Date("2026-09-25T12:00:00.000Z");
    const fimTesteFuturo = new Date("2026-10-08T12:00:00.000Z"); // faltam 13 dias de teste
    vi.useFakeTimers();
    vi.setSystemTime(agora);

    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirst = vi.fn().mockResolvedValue({
      id: "assinatura-pix-teste",
      perfilProfissionalId: "perfil-pix-teste",
      estado: "TESTE_ATIVO",
      mercadoPagoPreapprovalId: "preapp_antigo_pendente",
      fimPeriodoAtual: null,
      fimTeste: fimTesteFuturo,
    });
    const banco = {
      assinatura: { findFirst, updateMany },
      eventoMercadoPagoRecebido: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
    } as unknown as Pick<Prisma.TransactionClient, "assinatura" | "eventoMercadoPagoRecebido">;

    const aplicada = await processarAtualizacaoAssinaturaMercadoPago(
      {
        eventoId: "evt_pix_teste_mensal",
        eventoCriadoEm: agora,
        perfilProfissionalId: "perfil-pix-teste",
        mercadoPagoPayerId: "payer_teste",
        mercadoPagoPreapprovalId: null,
        estado: "ATIVA",
        fimPeriodoAtual: null,
        pagamentoPixId: "pix-teste",
        valorFaturaCentavos: PLANO_MENSAL.precoCentavos,
        moedaFatura: "BRL",
        diasAdicionaisPix: 30,
        metodoPagamento: "pix",
      },
      banco,
    );

    expect(aplicada).toBe(true);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          estado: "ATIVA",
          mercadoPagoPreapprovalId: null,
          // 2026-10-08 + 30 dias = 2026-11-07
          fimPeriodoAtual: new Date("2026-11-07T12:00:00.000Z"),
        }),
      }),
    );

    vi.useRealTimers();
  });

  it("preserva dias de teste gratuito somando +365 dias a partir do fimTeste para plano anual Pix", async () => {
    const agora = new Date("2026-09-25T12:00:00.000Z");
    const fimTesteFuturo = new Date("2026-10-08T12:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(agora);

    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirst = vi.fn().mockResolvedValue({
      id: "assinatura-pix-anual",
      perfilProfissionalId: "perfil-pix-anual",
      estado: "TESTE_ATIVO",
      mercadoPagoPreapprovalId: null,
      fimPeriodoAtual: null,
      fimTeste: fimTesteFuturo,
    });
    const banco = {
      assinatura: { findFirst, updateMany },
      eventoMercadoPagoRecebido: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
    } as unknown as Pick<Prisma.TransactionClient, "assinatura" | "eventoMercadoPagoRecebido">;

    const aplicada = await processarAtualizacaoAssinaturaMercadoPago(
      {
        eventoId: "evt_pix_teste_anual",
        eventoCriadoEm: agora,
        perfilProfissionalId: "perfil-pix-anual",
        mercadoPagoPayerId: "payer_teste",
        mercadoPagoPreapprovalId: null,
        estado: "ATIVA",
        fimPeriodoAtual: null,
        pagamentoPixId: "pix-teste-anual",
        valorFaturaCentavos: PLANO_ANUAL.precoCentavos,
        moedaFatura: "BRL",
        diasAdicionaisPix: 365,
        metodoPagamento: "pix",
      },
      banco,
    );

    expect(aplicada).toBe(true);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          estado: "ATIVA",
          mercadoPagoPreapprovalId: null,
          // 2026-10-08 + 365 dias = 2027-10-08
          fimPeriodoAtual: new Date("2027-10-08T12:00:00.000Z"),
        }),
      }),
    );

    vi.useRealTimers();
  });
});

