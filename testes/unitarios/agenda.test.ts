import { describe, expect, it } from "vitest";

import { gerarHorariosDisponiveis } from "../../src/modulos/agenda";
import {
  dataEstaNaJanelaAgendamento,
  intervaloTerminaNoMesmoDia,
  intervalosSeSobrepoem,
} from "../../src/modulos/agenda/regras";

describe("horários disponíveis", () => {
  it("remove horários que cruzam bloqueios ou ocupações", () => {
    const horarios = gerarHorariosDisponiveis({
      janelas: [{ inicioMinutos: 8 * 60, fimMinutos: 12 * 60 }],
      impedimentos: [{ inicioMinutos: 9 * 60 + 30, fimMinutos: 10 * 60 + 30 }],
      duracaoOcupacaoAgendaMinutos: 60,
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
      duracaoOcupacaoAgendaMinutos: 60,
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
        duracaoOcupacaoAgendaMinutos: 60,
        passoMinutos: 0,
      }),
    ).toThrow("passo deve ser um número inteiro positivo");

    expect(() =>
      gerarHorariosDisponiveis({
        janelas: [{ inicioMinutos: 12 * 60, fimMinutos: 8 * 60 }],
        impedimentos: [],
        duracaoOcupacaoAgendaMinutos: 60,
      }),
    ).toThrow("janela possui um intervalo inválido");
  });

  it("usa as mesmas regras temporais na consulta e na confirmação", () => {
    expect(
      dataEstaNaJanelaAgendamento("2026-08-15", "2026-10-14", 60),
    ).toBe(true);
    expect(
      dataEstaNaJanelaAgendamento("2026-08-15", "2026-10-15", 60),
    ).toBe(false);

    expect(
      intervaloTerminaNoMesmoDia(
        new Date("2026-08-15T23:00:00.000Z"),
        new Date("2026-08-16T00:00:00.000Z"),
        "UTC",
      ),
    ).toBe(true);
    expect(
      intervaloTerminaNoMesmoDia(
        new Date("2026-08-15T23:30:00.000Z"),
        new Date("2026-08-16T01:00:00.000Z"),
        "UTC",
      ),
    ).toBe(false);

    expect(
      intervalosSeSobrepoem(
        { inicioMinutos: 9 * 60, fimMinutos: 10 * 60 },
        { inicioMinutos: 9 * 60 + 30, fimMinutos: 10 * 60 + 30 },
      ),
    ).toBe(true);
  });
});
