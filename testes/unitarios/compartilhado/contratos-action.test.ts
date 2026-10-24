import { describe, expect, it } from "vitest";
import { z } from "zod";

import { executarComValidacao } from "@/compartilhado/validacao-action";

describe("contrato compartilhado das Actions", () => {
  it("retorna os dados quando a entrada é válida", async () => {
    const resultado = await executarComValidacao(
      z.object({ nome: z.string().min(1) }),
      { nome: "Ana" },
      async (input) => ({ saudacao: `Olá, ${input.nome}` }),
    );

    expect(resultado).toEqual({
      sucesso: true,
      dados: { saudacao: "Olá, Ana" },
    });
  });

  it("traduz os erros do Zod para ErroActionDTO", async () => {
    const resultado = await executarComValidacao(
      z.object({ pagina: z.number().int().positive() }),
      { pagina: 0 },
      async (input) => input,
    );

    expect(resultado).toMatchObject({
      sucesso: false,
      erro: {
        codigo: "DADOS_INVALIDOS",
        campos: [{ campo: "pagina" }],
      },
    });
  });

  // Regressões P2010 registradas nos testes de fogo do Antigravity.
  it.each([
    { code: "P2010", meta: { code: "23P01" } },
    { code: "P2010", meta: { database_error: "Reserva_sem_sobreposicao_ativa" } },
    { code: "P2010", meta: { code: "40P01" } },
    { code: "P2010", meta: { code: "40001" } },
    { code: "P2034" },
  ])("traduz conflito do banco %j em erro recuperável", async (erro) => {
    const resultado = await executarComValidacao(z.object({}), {}, async () => { throw erro; });
    expect(resultado).toMatchObject({ sucesso: false, erro: { codigo: "CONFLITO" } });
    if (!resultado.sucesso) {
      expect(resultado.erro.mensagem).toMatch(/horário|tente novamente/);
      expect(resultado.erro.mensagem).not.toMatch(/P2010|23P01|40P01|40001|P2034/);
    }
  });
});
