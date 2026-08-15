import { describe, expect, it } from "vitest";

import {
  criarReservaSchema,
  solicitarAlteracaoReservaSchema,
} from "../../src/modulos/agenda/esquemas";
import { dataLocalParaUtc } from "../../src/modulos/agenda/consultas";
import {
  calcularPermissoesReserva,
  decidirEstadoReserva,
  mascararEmail,
  mascararTelefoneWhatsapp,
} from "../../src/modulos/agenda/regras";

describe("contratos da agenda", () => {
  it("recusa uma reserva sem serviços", () => {
    const resultado = criarReservaSchema.safeParse({
      perfilSlug: "barbearia-do-joao",
      servicoIds: [],
      inicio: "2026-08-20T14:00:00.000Z",
      cliente: {
        nome: "Ana",
        email: "ana@example.com",
        telefoneWhatsapp: "82999999999",
      },
      observacoes: null,
    });

    expect(resultado.success).toBe(false);
  });

  it("exige novo horário somente para remarcação", () => {
    const cancelamento = solicitarAlteracaoReservaSchema.safeParse({
      tokenReserva: "f4fd84ec-b41b-4d18-883f-cdddf82ec25d",
      tipo: "CANCELAMENTO",
      motivo: "Imprevisto",
      novoInicio: null,
    });
    const remarcacao = solicitarAlteracaoReservaSchema.safeParse({
      tokenReserva: "f4fd84ec-b41b-4d18-883f-cdddf82ec25d",
      tipo: "REMARCACAO",
      motivo: "Imprevisto",
      novoInicio: null,
    });

    expect(cancelamento.success).toBe(true);
    expect(remarcacao.success).toBe(false);
  });

  it("aceita somente transições previstas pela arquitetura", () => {
    expect(
      decidirEstadoReserva("AGUARDANDO_CONFIRMACAO", "CONFIRMAR"),
    ).toBe("CONFIRMADA");
    expect(() =>
      decidirEstadoReserva("CONCLUIDA", "RECUSAR"),
    ).toThrow("transição de estado não é permitida");
  });

  it("converte a grade local usando o fuso do profissional", () => {
    expect(
      dataLocalParaUtc("2026-08-20", 9 * 60, "America/Maceio").toISOString(),
    ).toBe("2026-08-20T12:00:00.000Z");
  });

  it("não confia na UI para autorizar botões do profissional", () => {
    expect(
      calcularPermissoesReserva("AGUARDANDO_CONFIRMACAO", "CLIENTE"),
    ).toMatchObject({ podeConfirmar: false, podeRecusar: false });
    expect(
      calcularPermissoesReserva("AGUARDANDO_CONFIRMACAO", "PROFISSIONAL"),
    ).toMatchObject({ podeConfirmar: true, podeRecusar: true });
  });

  it("mascara os dados pessoais devolvidos pelo link público", () => {
    expect(mascararEmail("ana@example.com")).toBe("an***@example.com");
    expect(mascararTelefoneWhatsapp("11999991234")).toBe(
      "(11) 9****-1234",
    );
  });
});
