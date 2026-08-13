import { describe, expect, it } from "vitest";

import { enviarAvaliacaoSchema } from "../../src/modulos/avaliacoes/esquemas";
import { iniciarCheckoutAssinaturaSchema } from "../../src/modulos/assinaturas/esquemas";
import { obterAtalhoWhatsappSchema } from "../../src/modulos/notificacoes/esquemas";

describe("contratos dos módulos externos", () => {
  it("limita avaliações à escala de uma a cinco estrelas", () => {
    const resultado = enviarAvaliacaoSchema.safeParse({
      perfilSlug: "barbearia-do-joao",
      nomeAutor: "Ana",
      nota: 6,
      comentario: "Atendimento excelente",
      tokenTurnstile: "token-valido",
    });
    expect(resultado.success).toBe(false);
  });

  it("exige URLs absolutas no checkout", () => {
    const resultado = iniciarCheckoutAssinaturaSchema.safeParse({
      urlSucesso: "/painel/assinatura",
      urlCancelamento: "/painel/assinatura",
    });
    expect(resultado.success).toBe(false);
  });

  it("não aceita token público e id interno ao mesmo tempo no WhatsApp", () => {
    const resultado = obterAtalhoWhatsappSchema.safeParse({
      origem: "CLIENTE",
      tokenReserva: "f4fd84ec-b41b-4d18-883f-cdddf82ec25d",
      reservaId: "cm12345678901234567890123",
      destinatario: "PROFISSIONAL",
    });
    expect(resultado.success).toBe(false);
  });
});
