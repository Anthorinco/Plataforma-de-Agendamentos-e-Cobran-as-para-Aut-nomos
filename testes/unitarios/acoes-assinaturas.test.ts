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

import { iniciarCheckoutAssinaturaAction } from "@/modulos/assinaturas/acoes";

describe("configuração da assinatura mensal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.agendaja.test");
    dependencias.exigirPerfil.mockResolvedValue({
      id: "perfil-1",
      nomePublico: "Profissional",
      assinatura: { stripeCustomerId: "cus_123" },
    });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("falha com segurança quando o preço mensal não está configurado", async () => {
    vi.stubEnv("STRIPE_PLANO_MENSAL_PRICE_ID", "");

    const resultado = await iniciarCheckoutAssinaturaAction({
      urlSucesso: "https://app.agendaja.test/painel/assinatura?sucesso=1",
      urlCancelamento: "https://app.agendaja.test/painel/assinatura",
    });

    expect(resultado).toMatchObject({
      sucesso: false,
      erro: { codigo: "INTEGRACAO_INDISPONIVEL" },
    });
    expect(dependencias.criarCheckout).not.toHaveBeenCalled();
    expect(dependencias.criarCliente).not.toHaveBeenCalled();
  });
});
