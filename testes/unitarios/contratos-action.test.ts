import { describe, expect, it } from "vitest";
import { z } from "zod";

import { executarComValidacao } from "../../src/compartilhado/validacao-action";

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
});
