import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  exigirPerfil: vi.fn(),
  criarCliente: vi.fn(),
  criarCheckout: vi.fn(),
  criarPortal: vi.fn(),
}));

vi.mock("@/compartilhado/acesso-profissional", () => ({
  exigirPerfilProfissional: dependencias.exigirPerfil,
}));
vi.mock("@/compartilhado/stripe", () => ({
  criarClienteStripe: dependencias.criarCliente,
  criarCheckoutStripe: dependencias.criarCheckout,
  criarPortalStripe: dependencias.criarPortal,
}));

import {
  abrirPortalAssinaturaAction,
  iniciarCheckoutAssinaturaAction,
} from "@/modulos/assinaturas/acoes";

describe("ciclos de assinatura e URLs seguras", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.agendaja.test");
    vi.stubEnv("STRIPE_PLANO_MENSAL_PRICE_ID", "");
    vi.stubEnv("STRIPE_PLANO_ANUAL_PRICE_ID", "");
    dependencias.exigirPerfil.mockResolvedValue({
      id: "perfil-1",
      nomePublico: "Profissional",
      assinatura: { stripeCustomerId: "cus_123" },
    });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("falha com segurança quando o preço mensal não está configurado", async () => {
    vi.stubEnv("STRIPE_PLANO_MENSAL_PRICE_ID", "");

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "MENSAL" });

    expect(resultado).toMatchObject({
      sucesso: false,
      erro: { codigo: "INTEGRACAO_INDISPONIVEL" },
    });
    expect(dependencias.criarCheckout).not.toHaveBeenCalled();
    expect(dependencias.criarCliente).not.toHaveBeenCalled();
  });

  it("monta URLs de retorno no servidor e cria checkout", async () => {
    vi.stubEnv("STRIPE_PLANO_MENSAL_PRICE_ID", "price_123");
    dependencias.criarCheckout.mockResolvedValue({
      url: "https://checkout.stripe.com/c/pay/cs_test_123",
    });

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "MENSAL" });

    expect(resultado).toMatchObject({
      sucesso: true,
      dados: { url: "https://checkout.stripe.com/c/pay/cs_test_123" },
    });
    expect(dependencias.criarCheckout).toHaveBeenCalledWith({
      stripeCustomerId: "cus_123",
      perfilProfissionalId: "perfil-1",
      stripePriceId: "price_123",
      urlSucesso: "https://app.agendaja.test/painel/assinatura?resultado=sucesso",
      urlCancelamento: "https://app.agendaja.test/painel/assinatura?resultado=cancelado",
    });
  });

  it("usa o preço anual configurado na nova oferta", async () => {
    vi.stubEnv("STRIPE_PLANO_MENSAL_PRICE_ID", "price_mensal_novo");
    vi.stubEnv("STRIPE_PLANO_ANUAL_PRICE_ID", "price_anual");
    dependencias.criarCheckout.mockResolvedValue({ url: "https://checkout.stripe.com/test" });

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "ANUAL" });

    expect(resultado.sucesso).toBe(true);
    expect(dependencias.criarCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ stripePriceId: "price_anual" }),
    );
  });

  it("não oferece anual sem os dois novos preços", async () => {
    vi.stubEnv("STRIPE_PLANO_MENSAL_PRICE_ID", "");
    vi.stubEnv("STRIPE_PLANO_ANUAL_PRICE_ID", "price_anual");

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "ANUAL" });

    expect(resultado.sucesso).toBe(false);
    expect(dependencias.criarCheckout).not.toHaveBeenCalled();
  });

  it("não abre segunda assinatura para cliente já ativo", async () => {
    vi.stubEnv("STRIPE_PLANO_MENSAL_PRICE_ID", "price_mensal_novo");
    vi.stubEnv("STRIPE_PLANO_ANUAL_PRICE_ID", "price_anual");
    dependencias.exigirPerfil.mockResolvedValue({
      id: "perfil-1",
      nomePublico: "Profissional",
      assinatura: { estado: "ATIVA", stripeCustomerId: "cus_123" },
    });

    const resultado = await iniciarCheckoutAssinaturaAction({ ciclo: "ANUAL" });

    expect(resultado).toMatchObject({ sucesso: false, erro: { codigo: "ESTADO_INVALIDO" } });
    expect(dependencias.criarCheckout).not.toHaveBeenCalled();
  });

  it("monta URL de retorno do portal no servidor", async () => {
    dependencias.criarPortal.mockResolvedValue({
      url: "https://billing.stripe.com/p/session_test_123",
    });

    const resultado = await abrirPortalAssinaturaAction();

    expect(resultado).toMatchObject({
      sucesso: true,
      dados: { url: "https://billing.stripe.com/p/session_test_123" },
    });
    expect(dependencias.criarPortal).toHaveBeenCalledWith(
      "cus_123",
      "https://app.agendaja.test/painel/assinatura",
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
