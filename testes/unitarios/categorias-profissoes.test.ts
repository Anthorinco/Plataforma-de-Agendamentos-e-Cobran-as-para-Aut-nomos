import { describe, expect, it } from "vitest";

import {
  OPCOES_CATEGORIA_PROFISSIONAL,
  ehCategoriaPadrao,
  ehCategoriaNegocioPermitida,
  obterRotuloCategoriaProfissional,
} from "@/modulos/perfis/categorias";
import { listarCategoriasAction } from "@/modulos/perfis/acoes";
import { categoriaProfissionalSchema } from "@/modulos/perfis/esquemas";

describe("tipos de negócio do AgendaJá", () => {
  it("aceita apenas barbearias e salões no cadastro e no diretório", () => {
    expect(OPCOES_CATEGORIA_PROFISSIONAL.map((opcao) => opcao.id)).toEqual([
      "BARBEARIA",
      "SALAO_BELEZA",
    ]);
    expect(ehCategoriaPadrao("BARBEARIA")).toBe(true);
    expect(ehCategoriaPadrao("SALAO_BELEZA")).toBe(true);
    expect(categoriaProfissionalSchema.safeParse("TATUAGEM").success).toBe(false);
    expect(categoriaProfissionalSchema.safeParse("OUTROS").success).toBe(false);
    expect(categoriaProfissionalSchema.safeParse("Meu negócio").success).toBe(false);
    expect(ehCategoriaNegocioPermitida("CABELEIREIRO")).toBe(true);
    expect(ehCategoriaNegocioPermitida("TATUAGEM")).toBe(false);
  });

  it("exibe os dois tipos com nomes claros", () => {
    expect(obterRotuloCategoriaProfissional("BARBEARIA")).toBe("Barbearia");
    expect(obterRotuloCategoriaProfissional("SALAO_BELEZA")).toBe("Salão de beleza");
    expect(obterRotuloCategoriaProfissional("CABELEIREIRO")).toBe("Salão de beleza");
  });

  it("retorna apenas os dois tipos na lista pública", async () => {
    const resultado = await listarCategoriasAction();
    expect(resultado.sucesso).toBe(true);
    if (resultado.sucesso) {
      expect(resultado.dados.map((opcao) => opcao.id)).toEqual([
        "BARBEARIA",
        "SALAO_BELEZA",
      ]);
    }
  });
});
