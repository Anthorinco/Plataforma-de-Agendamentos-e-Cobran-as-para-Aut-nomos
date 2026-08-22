import { describe, expect, it } from "vitest";

import { validarPerfilProfissional } from "../../src/modulos/perfis";

const perfilValido = {
  slug: "barbearia-do-joao",
  nomePublico: "Barbearia do João",
  categoria: "BARBEARIA",
  telefoneWhatsapp: "82999999999",
  cidade: "Maceió",
  estado: "AL",
  fusoHorario: "America/Maceio",
  antecedenciaMinimaMinutos: 120,
  janelaAgendamentoDias: 60,
};

describe("perfil profissional", () => {
  it("aceita uma configuração completa e válida", () => {
    expect(() => validarPerfilProfissional(perfilValido)).not.toThrow();
  });

  it("aceita profissões e categorias personalizadas", () => {
    expect(() =>
      validarPerfilProfissional({
        ...perfilValido,
        categoria: "Designer de Sobrancelhas",
      }),
    ).not.toThrow();
  });

  it.each([
    [{ ...perfilValido, slug: "Barbearia do João" }, "link público"],
    [{ ...perfilValido, estado: "Alagoas" }, "sigla do estado"],
    [{ ...perfilValido, janelaAgendamentoDias: 0 }, "janela da agenda"],
  ])("recusa uma configuração inválida", (perfil, mensagemEsperada) => {
    expect(() => validarPerfilProfissional(perfil)).toThrow(mensagemEsperada);
  });
});
