import { describe, expect, it } from "vitest";

import { gerarHorariosDisponiveis } from "../../src/modulos/agenda";

describe("horários disponíveis", () => {
  it("remove horários que cruzam bloqueios ou ocupações", () => {
    const horarios = gerarHorariosDisponiveis({
      janelas: [{ inicioMinutos: 8 * 60, fimMinutos: 12 * 60 }],
      impedimentos: [{ inicioMinutos: 9 * 60 + 30, fimMinutos: 10 * 60 + 30 }],
      duracaoTotalMinutos: 60,
      passoMinutos: 30,
    });

    expect(horarios).toEqual([
      { inicioMinutos: 480, fimMinutos: 540 },
      { inicioMinutos: 510, fimMinutos: 570 },
      { inicioMinutos: 630, fimMinutos: 690 },
      { inicioMinutos: 660, fimMinutos: 720 },
    ]);
  });

  it("ordena e remove horários repetidos de janelas sobrepostas", () => {
    const horarios = gerarHorariosDisponiveis({
      janelas: [
        { inicioMinutos: 9 * 60, fimMinutos: 11 * 60 },
        { inicioMinutos: 8 * 60, fimMinutos: 10 * 60 },
      ],
      impedimentos: [],
      duracaoTotalMinutos: 60,
      passoMinutos: 60,
    });

    expect(horarios).toEqual([
      { inicioMinutos: 480, fimMinutos: 540 },
      { inicioMinutos: 540, fimMinutos: 600 },
      { inicioMinutos: 600, fimMinutos: 660 },
    ]);
  });

  it("recusa valores inválidos antes de calcular", () => {
    expect(() =>
      gerarHorariosDisponiveis({
        janelas: [{ inicioMinutos: 8 * 60, fimMinutos: 12 * 60 }],
        impedimentos: [],
        duracaoTotalMinutos: 60,
        passoMinutos: 0,
      }),
    ).toThrow("passo deve ser um número inteiro positivo");

    expect(() =>
      gerarHorariosDisponiveis({
        janelas: [{ inicioMinutos: 12 * 60, fimMinutos: 8 * 60 }],
        impedimentos: [],
        duracaoTotalMinutos: 60,
      }),
    ).toThrow("janela possui um intervalo inválido");
  });
});
