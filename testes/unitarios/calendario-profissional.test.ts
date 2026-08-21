import { describe, expect, it } from "vitest";

import {
  dataHoraLocalParaUtc,
  dataLocalParaUtc,
  obterHojeNoFuso,
  obterIntervaloSemanaNoFuso,
} from "@/modulos/agenda/calendario";

describe("calendário no fuso do profissional", () => {
  it.each([
    ["America/Maceio", "2026-08-21T13:00:00.000Z"],
    ["America/Sao_Paulo", "2026-08-21T13:00:00.000Z"],
    ["America/Rio_Branco", "2026-08-21T15:00:00.000Z"],
  ])("converte 10:00 de %s para UTC", (fusoHorario, esperado) => {
    expect(dataLocalParaUtc("2026-08-21", 10 * 60, fusoHorario).toISOString()).toBe(
      esperado,
    );
  });

  it("usa o dia local mesmo quando UTC já virou", () => {
    const agora = new Date("2026-08-22T01:30:00.000Z");

    expect(obterHojeNoFuso("America/Maceio", agora)).toBe("2026-08-21");
  });

  it("mantém a semana anterior até a segunda-feira começar no fuso", () => {
    expect(
      obterIntervaloSemanaNoFuso(
        "America/Maceio",
        new Date("2026-08-24T02:59:59.000Z"),
      ).inicioLocal,
    ).toBe("2026-08-17");

    expect(
      obterIntervaloSemanaNoFuso(
        "America/Maceio",
        new Date("2026-08-24T03:00:00.000Z"),
      ).inicioLocal,
    ).toBe("2026-08-24");
  });

  it("converte datetime-local e o término à meia-noite sem perder o dia", () => {
    expect(
      dataHoraLocalParaUtc("2026-08-21T23:30", "America/Maceio").toISOString(),
    ).toBe("2026-08-22T02:30:00.000Z");
    expect(
      dataLocalParaUtc("2026-08-21", 24 * 60, "America/Maceio").toISOString(),
    ).toBe("2026-08-22T03:00:00.000Z");
  });
});
