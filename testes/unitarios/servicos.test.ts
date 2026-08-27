import { describe, expect, it } from "vitest";

import {
  calcularCombinacaoServicos,
  converterReaisParaCentavos,
} from "../../src/modulos/servicos";

describe("combinação de serviços", () => {
  it("soma duração, intervalos, preços e cobranças antecipadas", () => {
    const resumo = calcularCombinacaoServicos([
      {
        nome: "Corte",
        duracaoMinutos: 45,
        intervaloAposMinutos: 10,
        precoCentavos: 5_000,
        regraCobranca: "PRESENCIAL",
        valorSinalCentavos: null,
        tipoLocal: "ENDERECO_FIXO",
      },
      {
        nome: "Barba",
        duracaoMinutos: 30,
        intervaloAposMinutos: 5,
        precoCentavos: 3_000,
        regraCobranca: "SINAL",
        valorSinalCentavos: 1_000,
        tipoLocal: "ENDERECO_FIXO",
      },
    ]);

    expect(resumo).toEqual({
      quantidadeServicos: 2,
      duracaoAtendimentoMinutos: 75,
      duracaoOcupacaoAgendaMinutos: 90,
      precoTotalCentavos: 8_000,
      valorAntecipadoCentavos: 1_000,
      tipoLocal: "ENDERECO_FIXO",
    });
  });

  it("calcula serviço único de 45m com 15m de intervalo separando atendimento de ocupação", () => {
    const resumo = calcularCombinacaoServicos([
      {
        nome: "Tatuagem Flash",
        duracaoMinutos: 45,
        intervaloAposMinutos: 15,
        precoCentavos: 15_000,
        regraCobranca: "SINAL",
        valorSinalCentavos: 5_000,
        tipoLocal: "ENDERECO_FIXO",
      },
    ]);

    expect(resumo).toEqual({
      quantidadeServicos: 1,
      duracaoAtendimentoMinutos: 45,
      duracaoOcupacaoAgendaMinutos: 60,
      precoTotalCentavos: 15_000,
      valorAntecipadoCentavos: 5_000,
      tipoLocal: "ENDERECO_FIXO",
    });
  });

  it("rejeita serviços com locais incompatíveis", () => {
    expect(() =>
      calcularCombinacaoServicos([
        {
          nome: "Maquiagem no estúdio",
          duracaoMinutos: 60,
          intervaloAposMinutos: 10,
          precoCentavos: 15_000,
          regraCobranca: "INTEGRAL_ANTECIPADO",
          valorSinalCentavos: null,
          tipoLocal: "ENDERECO_FIXO",
        },
        {
          nome: "Penteado a domicílio",
          duracaoMinutos: 60,
          intervaloAposMinutos: 10,
          precoCentavos: 20_000,
          regraCobranca: "SINAL",
          valorSinalCentavos: 5_000,
          tipoLocal: "DOMICILIO_CLIENTE",
        },
      ]),
    ).toThrowError("Os serviços escolhidos precisam usar o mesmo local.");
  });

  it("rejeita sinal maior que o preço do serviço", () => {
    expect(() =>
      calcularCombinacaoServicos([
        {
          nome: "Tatuagem pequena",
          duracaoMinutos: 120,
          intervaloAposMinutos: 30,
          precoCentavos: 20_000,
          regraCobranca: "SINAL",
          valorSinalCentavos: 25_000,
          tipoLocal: "ENDERECO_FIXO",
        },
      ]),
    ).toThrowError(
      "O sinal precisa ser maior que zero e não pode superar o preço.",
    );
  });

  it("converte valores brasileiros para centavos", () => {
    expect(converterReaisParaCentavos("150,00")).toBe(15_000);
    expect(converterReaisParaCentavos("49.90")).toBe(4_990);
    expect(converterReaisParaCentavos("valor inválido")).toBeNull();
  });
});
