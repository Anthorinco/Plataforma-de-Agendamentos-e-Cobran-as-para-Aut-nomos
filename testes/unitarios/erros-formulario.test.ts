import { describe, expect, it } from "vitest";

import { converterErrosPorCampo } from "@/compartilhado/erros-formulario";
import type { ErroActionDTO } from "@/compartilhado/contratos-action";

describe("erros de formulário", () => {
  it("converte mensagens do contrato em um mapa por campo", () => {
    const erro: ErroActionDTO = {
      codigo: "DADOS_INVALIDOS",
      mensagem: "Revise os campos.",
      campos: [
        { campo: "nomePublico", mensagens: ["Informe o nome."] },
        { campo: "cidade", mensagens: ["Informe a cidade.", "Use até 120 caracteres."] },
      ],
    };

    expect(converterErrosPorCampo(erro)).toEqual({
      nomePublico: ["Informe o nome."],
      cidade: ["Informe a cidade.", "Use até 120 caracteres."],
    });
  });

  it("junta entradas repetidas e devolve vazio sem erro", () => {
    expect(converterErrosPorCampo(null)).toEqual({});
    expect(
      converterErrosPorCampo({
        codigo: "DADOS_INVALIDOS",
        mensagem: "Revise os campos.",
        campos: [
          { campo: "inicio", mensagens: ["Informe o início."] },
          { campo: "inicio", mensagens: ["Use um horário válido."] },
        ],
      }),
    ).toEqual({
      inicio: ["Informe o início.", "Use um horário válido."],
    });
  });
});
