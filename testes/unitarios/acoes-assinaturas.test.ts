import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  exigirPerfil: vi.fn(),
  criarCheckout: vi.fn(),
  cancelarAssinatura: vi.fn(),
  obterAssinatura: vi.fn(),
  currentUser: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({ currentUser: dependencias.currentUser }));

vi.mock("@/compartilhado/acesso-profissional", () => ({
  exigirPerfilProfissional: dependencias.exigirPerfil,
}));
vi.mock("@/compartilhado/mercadopago", () => ({
  criarCheckoutAssinaturaMercadoPago: dependencias.criarCheckout,
  cancelarAssinaturaMercadoPago: dependencias.cancelarAssinatura,
  obterAssinaturaMercadoPago: dependencias.obterAssinatura,
}));
vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    assinatura: {
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  }),
}));

import {
  cancelarAssinaturaAction,
  iniciarCheckoutAssinaturaAction,
} from "@/modulos/assinaturas/acoes";

describe("ciclos de assinatura e URLs seguras com Mercado Pago", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.agendaja.test");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "");
    dependencias.currentUser.mockResolvedValue({
      primaryEmailAddressId: "email-1",
      emailAddresses: [{ id: "email-1", emailAddress: "joao@example.com" }],
    });
    dependencias.exigirPerfil.mockResolvedValue({
      id: "perfil-1",
      slug: "joao-barbeiro",
      nomePublico: "Profissional",
      assinatura: { mercadoPagoPreapprovalId: null },
    });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("falha com segurança quando a integração não está configurada", async () => {

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "MENSAL" });

    expect(resultado).toMatchObject({
      sucesso: false,
      erro: { codigo: "INTEGRACAO_INDISPONIVEL" },
    });
    expect(dependencias.criarCheckout).not.toHaveBeenCalled();
  });

  it("monta URLs de retorno no servidor e cria checkout no Mercado Pago", async () => {
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_teste");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "segredo_teste");
    dependencias.criarCheckout.mockResolvedValue({
      url: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=preapp_123",
      preapprovalId: "preapp_123",
    });

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "MENSAL" });

    expect(resultado).toMatchObject({
      sucesso: true,
      dados: {
        url: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=preapp_123",
      },
    });
    expect(dependencias.criarCheckout).toHaveBeenCalledWith({
      perfilProfissionalId: "perfil-1",
      payerEmail: "joao@example.com",
      motivo: "AgendaJá - assinatura mensal",
      precoCentavos: 3990,
      frequenciaMeses: 1,
      urlSucesso: "https://app.agendaja.test/painel/assinatura?resultado=sucesso",
    });
  });

  it("usa o valor e a frequência anual da oferta", async () => {
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_teste");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "segredo_teste");
    dependencias.criarCheckout.mockResolvedValue({
      url: "https://www.mercadopago.com.br/subscriptions/checkout?plan=anual",
      preapprovalId: "preapp_anual",
    });

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "ANUAL" });

    expect(resultado.sucesso).toBe(true);
    expect(dependencias.criarCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ precoCentavos: 35880, frequenciaMeses: 12 }),
    );
  });

  it("não oferece assinatura sem segredo do webhook", async () => {
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_teste");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "");

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "ANUAL" });

    expect(resultado.sucesso).toBe(false);
    expect(dependencias.criarCheckout).not.toHaveBeenCalled();
  });

  it("não abre segunda assinatura para cliente já ativo", async () => {
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_teste");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "segredo_teste");
    dependencias.exigirPerfil.mockResolvedValue({
      id: "perfil-1",
      slug: "joao-barbeiro",
      nomePublico: "Profissional",
      assinatura: { estado: "ATIVA", mercadoPagoPreapprovalId: "preapproval_123" },
    });

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "ANUAL" });

    expect(resultado).toMatchObject({ sucesso: false, erro: { codigo: "ESTADO_INVALIDO" } });
    expect(dependencias.criarCheckout).not.toHaveBeenCalled();
  });

  it("cancela assinatura ativa via Mercado Pago", async () => {
    dependencias.cancelarAssinatura.mockResolvedValue(true);
    dependencias.exigirPerfil.mockResolvedValue({
      id: "perfil-1",
      assinatura: { estado: "ATIVA", mercadoPagoPreapprovalId: "preapproval_123", fimPeriodoAtual: new Date("2099-01-01") },
    });

    const resultado = await cancelarAssinaturaAction();

    expect(resultado).toMatchObject({
      sucesso: true,
      dados: { cancelado: true },
    });
    expect(dependencias.cancelarAssinatura).toHaveBeenCalledWith("preapproval_123");
  });

  it("reutiliza checkout pendente do Mercado Pago quando o plano e valor são idênticos", async () => {
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_teste");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "segredo_teste");
    dependencias.exigirPerfil.mockResolvedValue({
      id: "perfil-1",
      slug: "joao-barbeiro",
      nomePublico: "Profissional",
      assinatura: { estado: "TESTE_ATIVO", mercadoPagoPreapprovalId: "preapp_pendente" },
    });
    dependencias.obterAssinatura.mockResolvedValue({
      status: "pending",
      init_point: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=preapp_pendente",
      auto_recurring: {
        transaction_amount: 39.9,
        currency_id: "BRL",
        frequency: 1,
        frequency_type: "months",
      },
    });

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "MENSAL" });

    expect(resultado).toMatchObject({
      sucesso: true,
      dados: {
        url: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=preapp_pendente",
      },
    });
    expect(dependencias.criarCheckout).not.toHaveBeenCalled();
    expect(dependencias.cancelarAssinatura).not.toHaveBeenCalled();
  });

  it("cancela checkout pendente anterior e gera novo ao trocar de ciclo (mensal para anual)", async () => {
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_teste");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "segredo_teste");
    dependencias.exigirPerfil.mockResolvedValue({
      id: "perfil-1",
      slug: "joao-barbeiro",
      nomePublico: "Profissional",
      assinatura: { estado: "TESTE_ATIVO", mercadoPagoPreapprovalId: "preapp_mensal_antiga" },
    });
    dependencias.obterAssinatura.mockResolvedValue({
      status: "pending",
      init_point: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=preapp_mensal_antiga",
      auto_recurring: {
        transaction_amount: 39.9,
        currency_id: "BRL",
        frequency: 1,
        frequency_type: "months",
      },
    });
    dependencias.criarCheckout.mockResolvedValue({
      url: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=preapp_anual_nova",
      preapprovalId: "preapp_anual_nova",
    });

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "ANUAL" });

    expect(resultado).toMatchObject({
      sucesso: true,
      dados: {
        url: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=preapp_anual_nova",
      },
    });
    expect(dependencias.cancelarAssinatura).toHaveBeenCalledWith("preapp_mensal_antiga");
    expect(dependencias.criarCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ precoCentavos: 35880, frequenciaMeses: 12 }),
    );
  });

  it("rejeita quando NEXT_PUBLIC_APP_URL não está configurada", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "MENSAL" });

    expect(resultado).toMatchObject({
      sucesso: false,
      erro: { codigo: "INTEGRACAO_INDISPONIVEL" },
    });
  });
});

