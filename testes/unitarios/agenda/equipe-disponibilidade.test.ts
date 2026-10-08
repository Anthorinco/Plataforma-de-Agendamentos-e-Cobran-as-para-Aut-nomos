import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const d = vi.hoisted(() => ({ prisma: vi.fn(), perfil: vi.fn() }));
vi.mock("@/compartilhado/prisma", () => ({ obterPrisma: d.prisma }));
vi.mock("@/modulos/perfis/consultas", () => ({
  obterPerfilPublicavelPorSlug: d.perfil,
}));

import {
  calcularHorariosDisponiveis,
  validarIntervaloDisponivel,
} from "@/modulos/agenda/consultas";
import { obterCandidatosEquipe } from "@/modulos/equipe/consultas";

const perfil = {
  id: "perfil",
  fusoHorario: "UTC",
  antecedenciaMinimaMinutos: 0,
  janelaAgendamentoDias: 60,
};
const ana = {
  id: "ana",
  nome: "Ana",
  ativo: true,
  usaGradeDoPerfil: true,
  atendeTodosServicos: true,
  servicos: [],
};
const bruno = { ...ana, id: "bruno", nome: "Bruno" };
const ocupacao = {
  membroEquipeId: ana.id,
  inicio: new Date("2026-10-09T09:00:00Z"),
  fim: new Date("2026-10-09T10:00:00Z"),
};

function banco(equipe = [ana, bruno]) {
  return {
    membroEquipe: {
      findMany: vi.fn().mockResolvedValue(equipe),
      findFirst: vi.fn().mockResolvedValue(ana),
    },
    servico: {
      findMany: vi
        .fn()
        .mockResolvedValue([
          {
            id: "corte",
            nome: "Corte",
            duracaoMinutos: 60,
            intervaloAposMinutos: 0,
            precoCentavos: 5000,
            regraCobranca: "PRESENCIAL",
            valorSinalCentavos: null,
            tipoLocal: "ENDERECO_FIXO",
          },
        ]),
    },
    janelaAtendimento: {
      findMany: vi
        .fn()
        .mockResolvedValue([
          { membroEquipeId: null, inicioMinutos: 540, fimMinutos: 720 },
        ]),
    },
    bloqueioAgenda: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    reserva: {
      findMany: vi.fn().mockResolvedValue([ocupacao]),
      findFirst: vi.fn().mockResolvedValue(null),
      updateManyAndReturn: vi.fn().mockResolvedValue([]),
    },
    historicoReserva: { createMany: vi.fn() },
  };
}

describe("disponibilidade por profissional", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-08T08:00:00Z"));
    d.perfil.mockResolvedValue(perfil);
  });
  afterEach(() => vi.useRealTimers());

  it("a reserva da Ana ocupa apenas a Ana; sem preferência encontra o Bruno", async () => {
    d.prisma.mockReturnValue(banco());
    const inicio = "2026-10-09T09:00:00.000Z";
    expect(
      (
        await calcularHorariosDisponiveis(
          "barbearia",
          ["corte"],
          "2026-10-09",
          null,
          ana.id,
        )
      ).map((h) => h.inicio),
    ).not.toContain(inicio);
    expect(
      (
        await calcularHorariosDisponiveis(
          "barbearia",
          ["corte"],
          "2026-10-09",
          null,
          bruno.id,
        )
      ).map((h) => h.inicio),
    ).toContain(inicio);
    const livres = await calcularHorariosDisponiveis(
      "barbearia",
      ["corte"],
      "2026-10-09",
    );
    expect(livres.map((h) => h.inicio)).toContain(inicio);
    expect(new Set(livres.map((h) => h.inicio)).size).toBe(livres.length);
  });

  it("reservas antigas sem responsável bloqueiam todos os profissionais", async () => {
    const db = banco();
    db.reserva.findMany.mockResolvedValue([
      { ...ocupacao, membroEquipeId: null },
    ]);
    d.prisma.mockReturnValue(db);
    expect(
      (
        await calcularHorariosDisponiveis("barbearia", ["corte"], "2026-10-09")
      ).map((h) => h.inicio),
    ).not.toContain(ocupacao.inicio.toISOString());
  });

  it("bloqueios individuais preservam a outra agenda e bloqueios gerais afetam toda a equipe", async () => {
    const db = banco();
    db.reserva.findMany.mockResolvedValue([]);
    db.bloqueioAgenda.findMany.mockResolvedValue([ocupacao]);
    d.prisma.mockReturnValue(db);
    expect(
      (
        await calcularHorariosDisponiveis(
          "barbearia",
          ["corte"],
          "2026-10-09",
          null,
          bruno.id,
        )
      ).map((h) => h.inicio),
    ).toContain(ocupacao.inicio.toISOString());
    db.bloqueioAgenda.findMany.mockResolvedValue([
      { ...ocupacao, membroEquipeId: null },
    ]);
    expect(
      (
        await calcularHorariosDisponiveis("barbearia", ["corte"], "2026-10-09")
      ).map((h) => h.inicio),
    ).not.toContain(ocupacao.inicio.toISOString());
  });

  it("a grade própria substitui a grade compartilhada", async () => {
    const db = banco([{ ...ana, usaGradeDoPerfil: false }]);
    db.reserva.findMany.mockResolvedValue([]);
    db.janelaAtendimento.findMany.mockResolvedValue([
      { membroEquipeId: null, inicioMinutos: 540, fimMinutos: 720 },
      { membroEquipeId: ana.id, inicioMinutos: 840, fimMinutos: 960 },
    ]);
    d.prisma.mockReturnValue(db);
    const horarios = await calcularHorariosDisponiveis(
      "barbearia",
      ["corte"],
      "2026-10-09",
      null,
      ana.id,
    );
    expect(horarios[0].inicio).toBe("2026-10-09T14:00:00.000Z");
  });

  it("profissional inativo, incompatível ou de outro perfil não vira sem preferência", async () => {
    const db = banco([
      { ...ana, ativo: false },
      { ...bruno, atendeTodosServicos: false },
    ]);
    d.prisma.mockReturnValue(db);
    expect(
      await calcularHorariosDisponiveis("barbearia", ["corte"], "2026-10-09"),
    ).toEqual([]);
    await expect(
      calcularHorariosDisponiveis(
        "barbearia",
        ["corte"],
        "2026-10-09",
        null,
        "outro-perfil",
      ),
    ).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    expect(
      await obterCandidatosEquipe(
        db as unknown as Parameters<typeof obterCandidatosEquipe>[0],
        perfil.id,
        ["corte"],
        ana.id,
        true,
      ),
    ).toMatchObject([{ id: ana.id }]);
  });

  it("revalida a disponibilidade do responsável e inclui reservas globais ao salvar", async () => {
    const db = banco();
    db.reserva.findFirst.mockResolvedValue(ocupacao);
    await expect(
      validarIntervaloDisponivel(
        db as unknown as Parameters<typeof validarIntervaloDisponivel>[0],
        perfil,
        ocupacao.inicio,
        ocupacao.fim,
        null,
        ana.id,
      ),
    ).rejects.toMatchObject({ codigo: "CONFLITO" });
    expect(db.reserva.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [{ membroEquipeId: null }, { membroEquipeId: ana.id }],
        }),
      }),
    );
  });
});
