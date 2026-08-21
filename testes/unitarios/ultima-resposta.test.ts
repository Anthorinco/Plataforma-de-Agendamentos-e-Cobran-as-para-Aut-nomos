import { describe, expect, it } from "vitest";

import { criarControleUltimaResposta } from "@/compartilhado/ultima-resposta";

describe("controle da última resposta", () => {
  it("ignora uma resposta antiga que termina depois da nova", () => {
    const controle = criarControleUltimaResposta();
    const aplicarPrimeira = controle.iniciar();
    const aplicarSegunda = controle.iniciar();
    const valores: string[] = [];

    aplicarSegunda(() => valores.push("segunda"));
    aplicarPrimeira(() => valores.push("primeira"));

    expect(valores).toEqual(["segunda"]);
  });
});
