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
    dependencias.criarEvento.mockResolvedValue({});
    dependencias.atualizarEvento.mockResolvedValue({});
    dependencias.reivindicarEvento.mockResolvedValue({ count: 1 });
    dependencias.atualizarAssinatura.mockResolvedValue(true);
  });

  const cartaoValido = {
    eventoId: "evt-cartao", eventoCriadoEm: new Date("2026-10-24T12:00:00Z"),
    perfilProfissionalId: "perfil", mercadoPagoPayerId: "payer", mercadoPagoPreapprovalId: "preapproval",
    estado: "ATIVA" as const, fimPeriodoAtual: new Date("2026-11-24T12:00:00Z"),
    metodoPagamento: "cartao" as const, planoId: null,
    valorFaturaCentavos: 3990, moedaFatura: "BRL", valorRecorrenciaCentavos: 3990,
    moedaRecorrencia: "BRL", frequenciaRecorrencia: 1, tipoFrequenciaRecorrencia: "months",
  };

  it.each([
    { planoId: "plano-legado" }, { valorFaturaCentavos: 2999 }, { valorRecorrenciaCentavos: 2999 },
    { moedaFatura: "USD" }, { moedaRecorrencia: "USD" }, { frequenciaRecorrencia: 2 },
    { tipoFrequenciaRecorrencia: "days" },
  ])("não concede acesso a cartão com oferta divergente: %j", async (alteracao) => {
    await expect(processarEventoMercadoPago(evento, { ...cartaoValido, ...alteracao })).rejects.toThrow("não confere com a oferta");
    expect(dependencias.atualizarAssinatura).not.toHaveBeenCalled();
    expect(dependencias.reivindicarEvento).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ estado: "FALHOU" }) }));
  });

  it.each([[3990, 1], [35880, 12]])("aceita oferta de cartão %i/%i meses", async (preco, meses) => {
    const atualizacao = { ...cartaoValido, valorFaturaCentavos: preco, valorRecorrenciaCentavos: preco, frequenciaRecorrencia: meses };
    await expect(processarEventoMercadoPago(evento, atualizacao)).resolves.toBe("PROCESSADO");
    expect(dependencias.atualizarAssinatura).toHaveBeenCalledWith(atualizacao);
  });
  it("ignora tópicos de outro produto antes de reivindicar ou alterar a assinatura", async () => {
    await expect(processarEventoMercadoPago({ ...evento, type: "merchant_order" })).resolves.toBe("IGNORADO");
    expect(dependencias.criarEvento).not.toHaveBeenCalled();
    expect(dependencias.normalizarEvento).not.toHaveBeenCalled();
    expect(dependencias.atualizarAssinatura).not.toHaveBeenCalled();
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

  it("processa evento de pagamento Pix aprovado e valida oferta com sucesso", async () => {
    const eventoPix: EventoMercadoPagoPayload = {
      id: "evt_pix_1",
      type: "payment",
      action: "payment.created",
      data: { id: "pay_123" },
    };

    dependencias.criarEvento.mockResolvedValue({});
    dependencias.normalizarEvento.mockResolvedValue({
      eventoId: "evt_pix_1",
      eventoCriadoEm: new Date(),
      perfilProfissionalId: "perfil-1",
      mercadoPagoPayerId: "payer-1",
      mercadoPagoPreapprovalId: null,
      estado: "ATIVA",
      fimPeriodoAtual: null,
      diasAdicionaisPix: 30,
      valorFaturaCentavos: 3990,
      moedaFatura: "BRL",
      metodoPagamento: "pix",
    });
    dependencias.atualizarAssinatura.mockResolvedValue(true);

    const resultado = await processarEventoMercadoPago(eventoPix);

    expect(resultado).toBe("PROCESSADO");
    expect(dependencias.atualizarAssinatura).toHaveBeenCalled();
  });

  it("rejeita evento Pix com valor divergente da oferta", async () => {
    const eventoPix: EventoMercadoPagoPayload = {
      id: "evt_pix_invalido",
      type: "payment",
      action: "payment.created",
      data: { id: "pay_999" },
    };

    dependencias.criarEvento.mockResolvedValue({});
    dependencias.normalizarEvento.mockResolvedValue({
      eventoId: "evt_pix_invalido",
      eventoCriadoEm: new Date(),
      perfilProfissionalId: "perfil-1",
      mercadoPagoPayerId: "payer-1",
      mercadoPagoPreapprovalId: null,
      estado: "ATIVA",
      fimPeriodoAtual: null,
      diasAdicionaisPix: 30,
      valorFaturaCentavos: 1000, // Menor que 3990
      moedaFatura: "BRL",
      metodoPagamento: "pix",
    });

    await expect(processarEventoMercadoPago(eventoPix)).rejects.toThrow(
      "Valor do pagamento PIX da assinatura não confere com a oferta.",
    );
  });
});

