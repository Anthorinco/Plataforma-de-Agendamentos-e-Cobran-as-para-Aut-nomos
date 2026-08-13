import { describe, expect, it } from "vitest";

import { salvarPerfilProfissionalSchema } from "../../src/modulos/perfis/esquemas";
import { calcularPendenciasPerfil } from "../../src/modulos/perfis/regras";
import { salvarServicoSchema } from "../../src/modulos/servicos/esquemas";

describe("contratos de perfis e serviços", () => {
  it("recusa um perfil cujo link público não é seguro", () => {
    const resultado = salvarPerfilProfissionalSchema.safeParse({
      slug: "Barbearia do João",
      nomePublico: "Barbearia do João",
      categoria: "BARBEARIA",
      biografia: null,
      telefoneWhatsapp: "82999999999",
      instagram: null,
      enderecoCompleto: null,
      instrucoesCobrancaExterna: null,
      cidade: "Maceió",
      estado: "AL",
      fusoHorario: "America/Maceio",
      antecedenciaMinimaMinutos: 120,
      janelaAgendamentoDias: 60,
    });

    expect(resultado.success).toBe(false);
  });

  it("recusa um sinal maior que o preço do serviço", () => {
    const resultado = salvarServicoSchema.safeParse({
      servicoId: null,
      nome: "Tatuagem pequena",
      descricao: null,
      duracaoMinutos: 120,
      intervaloAposMinutos: 30,
      precoCentavos: 20_000,
      regraCobranca: "SINAL",
      valorSinalCentavos: 25_000,
      tipoLocal: "ENDERECO_FIXO",
    });

    expect(resultado.success).toBe(false);
  });

  it("mantém fora do diretório um perfil sem agenda e serviço", () => {
    const pendencias = calcularPendenciasPerfil({
      nomePublico: "Barbearia do João",
      categoria: "BARBEARIA",
      telefoneWhatsapp: "82999999999",
      cidade: "Maceió",
      estado: "AL",
      instrucoesCobrancaExterna: null,
      possuiServicoAtivo: false,
      possuiServicoComAntecipacao: false,
      possuiJanelaAtendimento: false,
      assinatura: {
        estado: "TESTE_ATIVO",
        fimTeste: new Date("2026-08-20T00:00:00.000Z"),
        fimPeriodoAtual: null,
      },
      agora: new Date("2026-08-13T00:00:00.000Z"),
    });

    expect(pendencias).toEqual(["SERVICO_ATIVO", "JANELA_ATENDIMENTO"]);
  });
});
