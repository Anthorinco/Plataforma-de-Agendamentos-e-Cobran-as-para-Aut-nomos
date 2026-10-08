import { describe, expect, it } from "vitest";

import {
  criarEstadoInicialReserva,
  reduzirFluxoReserva,
} from "@/modulos/agenda/fluxo-reserva";
import type { HorarioDisponivelDTO } from "@/modulos/agenda/contratos";

const horario: HorarioDisponivelDTO = {
  inicio: "2026-08-21T13:00:00.000Z",
  fim: "2026-08-21T14:00:00.000Z",
  duracaoAtendimentoMinutos: 60,
  duracaoOcupacaoAgendaMinutos: 60,
  precoTotalCentavos: 5_000,
  valorAntecipadoCentavos: 1_000,
};

describe("etapas da reserva pública", () => {
  it("descarta horários e ignora respostas antigas ao trocar de profissional", () => {
    const estado = { etapa: "HORARIO" as const, servicoIds: ["corte"], dataLocal: "2026-08-21", resultadoHorarios: { sucesso: true as const, dados: [horario] }, horario, membroEquipeId: "ana" };
    const trocado = reduzirFluxoReserva(estado, { tipo: "SELECIONAR_PROFISSIONAL", membroEquipeId: "bruno" });
    expect(trocado).toMatchObject({ membroEquipeId: "bruno", horario: null, resultadoHorarios: null });
    expect(reduzirFluxoReserva(trocado, { tipo: "RECEBER_HORARIOS", dataLocal: estado.dataLocal, membroEquipeId: "ana", resultado: { sucesso: true, dados: [horario] } })).toBe(trocado);
  });
  it("não avança sem serviço ou horário selecionado", () => {
    const inicial = criarEstadoInicialReserva();
    expect(reduzirFluxoReserva(inicial, { tipo: "AVANCAR_HORARIO" })).toBe(inicial);

    const comServico = reduzirFluxoReserva(inicial, {
      tipo: "ALTERNAR_SERVICO",
      servicoId: "servico-1",
    });
    const etapaHorario = reduzirFluxoReserva(comServico, {
      tipo: "AVANCAR_HORARIO",
    });

    expect(etapaHorario.etapa).toBe("HORARIO");
    expect(reduzirFluxoReserva(etapaHorario, { tipo: "AVANCAR_DADOS" })).toBe(
      etapaHorario,
    );
  });

  it("só cria a etapa de dados depois de escolher um horário", () => {
    const comServico = reduzirFluxoReserva(criarEstadoInicialReserva(), {
      tipo: "ALTERNAR_SERVICO",
      servicoId: "servico-1",
    });
    const etapaHorario = reduzirFluxoReserva(comServico, {
      tipo: "AVANCAR_HORARIO",
    });
    const comHorario = reduzirFluxoReserva(etapaHorario, {
      tipo: "SELECIONAR_HORARIO",
      horario,
    });
    const etapaDados = reduzirFluxoReserva(comHorario, {
      tipo: "AVANCAR_DADOS",
    });

    expect(etapaDados).toMatchObject({
      etapa: "DADOS",
      servicoIds: ["servico-1"],
      horario,
    });
  });

  it("voltar aos serviços descarta data e horário impossíveis", () => {
    const estado = {
      etapa: "HORARIO" as const,
      servicoIds: ["servico-1"],
      dataLocal: "2026-08-21",
      resultadoHorarios: { sucesso: true as const, dados: [horario] },
      horario,
    };

    expect(reduzirFluxoReserva(estado, { tipo: "VOLTAR_SERVICOS" })).toEqual({
      etapa: "SERVICOS",
      servicoIds: ["servico-1"],
    });
  });
});

describe("descrição humana do fuso horário", () => {
  it("descreve o fuso horário com cidade e estado do profissional", async () => {
    const { descreverFusoHorarioHumano } = await import(
      "@/modulos/agenda/componentes/fluxo-reserva"
    );

    expect(
      descreverFusoHorarioHumano("America/Sao_Paulo", "São Paulo", "SP"),
    ).toBe("Horário de Brasília (fuso local de São Paulo/SP)");

    expect(
      descreverFusoHorarioHumano("America/Manaus", "Manaus", "AM"),
    ).toBe("Horário do Amazonas (GMT-4) (fuso local de Manaus/AM)");

    expect(
      descreverFusoHorarioHumano("America/Cuiaba", "Cuiabá", "MT"),
    ).toBe("Horário do Mato Grosso (GMT-4) (fuso local de Cuiabá/MT)");

    expect(
      descreverFusoHorarioHumano("America/Sao_Paulo", null, null),
    ).toBe("Horário de Brasília (horário local do profissional)");
  });
});
