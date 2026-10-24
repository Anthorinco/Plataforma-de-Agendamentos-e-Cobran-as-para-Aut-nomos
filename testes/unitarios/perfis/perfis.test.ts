import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { validarPerfilProfissional } from "@/modulos/perfis";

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

describe("formatação limpa de endereço público", () => {
  it("remove fragmentos pendentes de número e inclui cidade/UF quando necessário", async () => {
    const { formatarEnderecoPublico } = await import(
      "@/modulos/perfis/componentes/perfil-publico"
    );

    // Quando não inclui cidade/UF, anexa no mesmo contexto
    expect(
      formatarEnderecoPublico("Rua das Flores, Centro, nº", "São Paulo", "SP"),
    ).toBe("Rua das Flores, Centro — São Paulo, SP");
    expect(
      formatarEnderecoPublico("Av. Paulista, nº ", "São Paulo", "SP"),
    ).toBe("Av. Paulista — São Paulo, SP");
    expect(
      formatarEnderecoPublico(
        "Rua Monsenhor Jason - Sílvio Romero",
        "Lagarto",
        "SE",
      ),
    ).toBe("Rua Monsenhor Jason - Sílvio Romero — Lagarto, SE");

    // Quando já contém a cidade no texto, não duplica
    expect(
      formatarEnderecoPublico(
        "Rua 15 de Novembro, 120, Curitiba - PR",
        "Curitiba",
        "PR",
      ),
    ).toBe("Rua 15 de Novembro, 120, Curitiba - PR");

    // Valores vazios retornam cidade, estado
    expect(formatarEnderecoPublico(null, "Maceió", "AL")).toBe("Maceió, AL");
    expect(formatarEnderecoPublico("", "Maceió", "AL")).toBe("Maceió, AL");
  });
});

describe("apresentação de reputação no perfil público", () => {
  it("SecaoAvaliacoesPublicas diferencia erro de carregamento de ausência de avaliações", async () => {
    const { SecaoAvaliacoesPublicas } = await import(
      "@/modulos/perfis/componentes/perfil-publico"
    );

    // Renderiza elemento com erro de carregamento sem quebrar
    const elementoErro = SecaoAvaliacoesPublicas({
      avaliacoes: [],
      turnstileSiteKey: null,
      totalAvaliacoes: 5,
      erroCarregamento: true,
    });

    const htmlErro = renderToStaticMarkup(elementoErro);
    expect(htmlErro).toContain("Não foi possível carregar os comentários recentes");
    expect(htmlErro).not.toContain("Ainda não há avaliações");

    // Renderiza elemento com amostra recente
    const elementoAmostra = SecaoAvaliacoesPublicas({
      avaliacoes: [
        {
          id: "av-1",
          nomeAutor: "Ana",
          nota: 5,
          comentario: "Excelente!",
          publicadaEm: "2026-09-17T12:00:00Z",
        },
      ],
      turnstileSiteKey: null,
      totalAvaliacoes: 10,
      erroCarregamento: false,
    });

    const htmlAmostra = renderToStaticMarkup(elementoAmostra);
    expect(htmlAmostra).toContain("Mostrando as 1 avaliações mais recentes");
    expect(htmlAmostra).toContain("Excelente!");
    expect(htmlAmostra).not.toContain("Não foi possível carregar os comentários");
  });
});


