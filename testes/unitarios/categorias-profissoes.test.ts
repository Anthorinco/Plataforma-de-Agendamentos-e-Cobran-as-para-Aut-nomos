import { describe, expect, it } from "vitest";

import {
  OPCOES_CATEGORIA_FORMULARIO,
  OPCOES_CATEGORIA_PROFISSIONAL,
  VALOR_CATEGORIA_OUTROS,
  ehCategoriaPadrao,
  ehCategoriaProfissional,
  obterRotuloCategoriaProfissional,
} from "@/modulos/perfis/categorias";
import { listarCategoriasAction } from "@/modulos/perfis/acoes";

describe("catálogo de profissões e categorias (segurança e flexibilidade)", () => {
  it("inclui profissões autônomas populares e não inclui 'OUTROS' na lista do diretório", () => {
    // Lista do diretório/busca pública
    const ids = OPCOES_CATEGORIA_PROFISSIONAL.map((op) => op.id);
    expect(ids).toContain("TATUAGEM");
    expect(ids).toContain("BARBEARIA");
    expect(ids).toContain("CABELEIREIRO");
    expect(ids).toContain("MANICURE");
    expect(ids).toContain("MAQUIAGEM");
    expect(ids).toContain("ESTETICA");
    expect(ids).toContain("PSICOLOGIA");
    expect(ids).toContain("NUTRICIONISTA");
    expect(ids).toContain("PERSONAL_TRAINER");
    expect(ids).toContain("FOTOGRAFIA");
    expect(ids).toContain("ARTESANATO");

    // 'OUTROS' NÃO deve estar na lista de busca pública para evitar poluição e DoS
    expect(ids).not.toContain(VALOR_CATEGORIA_OUTROS);
  });

  it("disponibiliza a opção 'Outros' exclusivamente no formulário de criação/edição", () => {
    const idsFormulario = OPCOES_CATEGORIA_FORMULARIO.map((op) => op.id);
    expect(idsFormulario).toContain(VALOR_CATEGORIA_OUTROS);
    expect(idsFormulario.length).toBe(OPCOES_CATEGORIA_PROFISSIONAL.length + 1);

    const opcaoOutros = OPCOES_CATEGORIA_FORMULARIO.find(
      (op) => op.id === VALOR_CATEGORIA_OUTROS,
    );
    expect(opcaoOutros?.rotulo).toBe("Outros (escreva o nome da profissão)");
  });

  it("ehCategoriaPadrao valida somente categorias padronizadas do diretório", () => {
    expect(ehCategoriaPadrao("TATUAGEM")).toBe(true);
    expect(ehCategoriaPadrao("BARBEARIA")).toBe(true);
    expect(ehCategoriaPadrao("Marceneiro")).toBe(false);
    expect(ehCategoriaPadrao(VALOR_CATEGORIA_OUTROS)).toBe(false);
    expect(ehCategoriaPadrao("")).toBe(false);
  });

  it("ehCategoriaProfissional aceita categorias padrão e profissões personalizadas válidas", () => {
    expect(ehCategoriaProfissional("TATUAGEM")).toBe(true);
    expect(ehCategoriaProfissional(VALOR_CATEGORIA_OUTROS)).toBe(true);
    expect(ehCategoriaProfissional("Marceneiro")).toBe(true);
    expect(ehCategoriaProfissional("Artesão em Madeira")).toBe(true);

    // Rejeita valores muito curtos ou muito longos
    expect(ehCategoriaProfissional("A")).toBe(false);
    expect(ehCategoriaProfissional("   ")).toBe(false);
  });

  it("obterRotuloCategoriaProfissional formata categorias padrão e preserva texto personalizado", () => {
    expect(obterRotuloCategoriaProfissional("TATUAGEM")).toBe(
      "Tatuador(a) / Piercer",
    );
    expect(obterRotuloCategoriaProfissional("BARBEARIA")).toBe("Barbeiro(a)");
    expect(obterRotuloCategoriaProfissional("Marceneiro Artesanal")).toBe(
      "Marceneiro Artesanal",
    );
    expect(obterRotuloCategoriaProfissional("OUTROS")).toBe("Outros");
  });

  it("listarCategoriasAction retorna as categorias padronizadas sem efetuar consultas pesadas no banco", async () => {
    const resultado = await listarCategoriasAction();
    expect(resultado.sucesso).toBe(true);
    if (!resultado.sucesso) return;

    const idsRetornados = resultado.dados.map((c) => c.id);
    expect(idsRetornados).toEqual(
      OPCOES_CATEGORIA_PROFISSIONAL.map((c) => c.id),
    );
    expect(idsRetornados).not.toContain(VALOR_CATEGORIA_OUTROS);
  });
});
