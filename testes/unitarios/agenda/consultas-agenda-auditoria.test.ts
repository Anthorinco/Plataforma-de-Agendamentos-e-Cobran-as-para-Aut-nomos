import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  obterPerfilPublicavelPorSlug: vi.fn(),
  obterPrisma: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: dependencias.obterPrisma,
}));

vi.mock("@/modulos/perfis/consultas", () => ({
  obterPerfilPublicavelPorSlug: dependencias.obterPerfilPublicavelPorSlug,
}));

import {
  calcularHorariosDisponiveis,
  paraReservaDTO,
} from "@/modulos/agenda/consultas";

describe("consulta de disponibilidade da agenda", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-15T08:00:00.000Z"));
    dependencias.obterPerfilPublicavelPorSlug.mockResolvedValue({
      id: "perfil-1",
      fusoHorario: "UTC",
      antecedenciaMinimaMinutos: 0,
      janelaAgendamentoDias: 60,
    });
  });

  it("ignora a própria reserva ao calcular opções de remarcação", async () => {
    const reservaAtual = {
      id: "reserva-atual",
      inicio: new Date("2026-08-16T09:00:00.000Z"),
      fim: new Date("2026-08-16T10:00:00.000Z"),
    };
    const reservaFindMany = vi.fn(({ where }) =>
      where.id?.not === reservaAtual.id ? [] : [reservaAtual],
    );

    dependencias.obterPrisma.mockReturnValue({
      membroEquipe: { findMany: vi.fn().mockResolvedValue([]) },
      servico: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "servico-1",
            nome: "Corte",
            duracaoMinutos: 60,
            intervaloAposMinutos: 0,
            precoCentavos: 5_000,
            regraCobranca: "PRESENCIAL",
            valorSinalCentavos: null,
            tipoLocal: "ENDERECO_FIXO",
          },
        ]),
      },
      janelaAtendimento: {
        findMany: vi.fn().mockResolvedValue([
          { inicioMinutos: 9 * 60, fimMinutos: 12 * 60 },
        ]),
      },
      bloqueioAgenda: { findMany: vi.fn().mockResolvedValue([]) },
      reserva: {
        findMany: reservaFindMany,
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    });

    const horarios = await calcularHorariosDisponiveis(
      "barbearia-do-joao",
      ["servico-1"],
      "2026-08-16",
      "reserva-atual",
    );

    expect(horarios.map(({ inicio }) => inicio)).toContain(
      "2026-08-16T09:00:00.000Z",
    );
  });

  it("expõe dados pessoais completos somente ao profissional", () => {
    const reserva = {
      id: "reserva-1",
      tokenPublico: "f4fd84ec-b41b-4d18-883f-cdddf82ec25d",
      chaveIdempotenciaOrigem: null,
      perfilProfissionalId: "perfil-1",
      membroEquipeId: null,
      membroEquipeNome: null,
      clienteClerkUsuarioId: null,
      clienteNome: "Ana",
      clienteEmail: "ana@example.com",
      clienteTelefoneWhatsapp: "11999991234",
      estado: "CONFIRMADA" as const,
      inicio: new Date("2026-08-16T09:00:00.000Z"),
      fim: new Date("2026-08-16T10:00:00.000Z"),
      observacoes: null,
      precoTotalCentavos: 5_000,
      valorAntecipadoCentavos: 0,
      instrucoesCobrancaExterna: null,
      pagamentoInformadoEm: null,
      pagamentoConfirmadoEm: null,
      pagamentoPresencialConfirmado: false,
      expiraEm: null,
      motivoRecusa: null,
      criadoEm: new Date("2026-08-15T00:00:00.000Z"),
      atualizadoEm: new Date("2026-08-15T00:00:00.000Z"),
      perfilProfissional: {
        slug: "barbearia-do-joao",
        nomePublico: "Barbearia do João",
        telefoneWhatsapp: "11988887777",
        fusoHorario: "America/Sao_Paulo",
      },
      servicos: [],
      solicitacoesAlteracao: [],
    } as Parameters<typeof paraReservaDTO>[0];

    expect(paraReservaDTO(reserva, "CLIENTE")).toMatchObject({
      profissional: { fusoHorario: "America/Sao_Paulo" },
      cliente: {
        email: "an***@example.com",
        telefoneWhatsapp: "(11) 9****-1234",
      },
    });
    expect(paraReservaDTO(reserva, "PROFISSIONAL").cliente).toEqual({
      nome: "Ana",
      email: "ana@example.com",
      telefoneWhatsapp: "11999991234",
    });
  });
});
