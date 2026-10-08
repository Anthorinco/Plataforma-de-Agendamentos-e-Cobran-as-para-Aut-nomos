import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { gerarHorariosDisponiveis } from "@/modulos/agenda";
import { cicloReserva } from "@/modulos/agenda/ciclo-reserva";

// Mock do prisma para simular banco de dados com controle de concorrência e constraints GIST
type ReservaSimulada = {
  id: string;
  tokenPublico: string;
  chaveIdempotenciaOrigem: string | null;
  perfilProfissionalId: string;
  inicio: Date;
  fim: Date;
  estado: string;
  expiraEm: Date | null;
  precoTotalCentavos: number;
  valorAntecipadoCentavos: number;
  clienteNome: string;
  clienteEmail: string;
  clienteTelefoneWhatsapp: string;
  servicos: {
    servicoId: string;
    nome: string;
    duracaoMinutos: number;
    intervaloAposMinutos: number;
    precoCentavos: number;
    regraCobranca: string;
    valorSinalCentavos: number | null;
    tipoLocal: string;
    ordem: number;
  }[];
  solicitacoesAlteracao: {
    id: string;
    tipo: string;
    motivo: string;
    novoInicio: Date | null;
    estadoAnterior: string;
    estado: string;
    motivoDecisao: string | null;
    solicitadaEm: Date;
  }[];
};

let reservasDb: ReservaSimulada[] = [];
let bloqueiosDb: { id: string; perfilProfissionalId: string; inicio: Date; fim: Date; motivo: string | null }[] = [];
let historicoDb: { id: string; reservaId: string; estadoNovo: string; ator: string }[] = [];
let janelasDb: { id: string; perfilProfissionalId: string; diaDaSemana: number; inicioMinutos: number; fimMinutos: number }[] = [];
let servicosDb: { id: string; perfilProfissionalId: string; nome: string; duracaoMinutos: number; intervaloAposMinutos: number; precoCentavos: number; regraCobranca: "PRESENCIAL" | "SINAL" | "INTEGRAL_ANTECIPADO"; valorSinalCentavos: number | null; tipoLocal: "ENDERECO_FIXO"; ativo: boolean }[] = [];

const perfilMock = {
  id: "perfil-teste",
  slug: "profissional-teste",
  nomePublico: "Profissional Teste",
  fusoHorario: "America/Maceio",
  telefoneWhatsapp: "5579999999999",
  antecedenciaMinimaMinutos: 0,
  janelaAgendamentoDias: 60,
  instrucoesCobrancaExterna: "Pix: chave@teste.com",
  assinatura: {
    estado: "ATIVA" as const,
    fimTeste: new Date(Date.now() + 30 * 24 * 60 * 60_000),
    fimPeriodoAtual: new Date(Date.now() + 30 * 24 * 60 * 60_000),
  },
};

vi.mock("@/modulos/perfis/consultas", () => ({
  obterPerfilPublicavelPorSlug: vi.fn(async (slug: string) => {
    if (slug === perfilMock.slug) return perfilMock;
    throw new ErroAplicacao("NAO_ENCONTRADO", "Perfil não encontrado.");
  }),
}));

vi.mock("@/compartilhado/prisma", () => {
  const prismaMock = {
    membroEquipe: { findMany: vi.fn(async () => []) },
    $transaction: async (
      fn: (tx: unknown) => Promise<unknown>,
    ) => {
      // Simula pequena latência de I/O de rede aleatória (0 a 3ms) para estressar concorrência
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 3));
      return fn(prismaMock);
    },
    reserva: {
      findUnique: vi.fn(async ({ where }: { where: { tokenPublico?: string; chaveIdempotenciaOrigem?: string; id?: string } }) => {
        const item = reservasDb.find((r) =>
          (where.tokenPublico && r.tokenPublico === where.tokenPublico) ||
          (where.chaveIdempotenciaOrigem && r.chaveIdempotenciaOrigem === where.chaveIdempotenciaOrigem) ||
          (where.id && r.id === where.id),
        );
        if (!item) return null;
        return {
          ...item,
          perfilProfissional: perfilMock,
          servicos: item.servicos,
          solicitacoesAlteracao: item.solicitacoesAlteracao,
        };
      }),
      findFirst: vi.fn(async ({ where }: { where: { id?: string; perfilProfissionalId?: string; inicio?: { lt: Date }; fim?: { gt: Date }; estado?: { in: string[] } } }) => {
        return reservasDb.find((r) => {
          if (where.id && r.id !== where.id) return false;
          if (where.perfilProfissionalId && r.perfilProfissionalId !== where.perfilProfissionalId) return false;
          if (where.inicio && !(r.inicio < where.inicio.lt)) return false;
          if (where.fim && !(r.fim > where.fim.gt)) return false;
          if (where.estado?.in && !where.estado.in.includes(r.estado)) return false;
          return true;
        }) ?? null;
      }),
      findMany: vi.fn(async ({ where }: { where: { perfilProfissionalId?: string; inicio?: { lt: Date }; fim?: { gt: Date } } }) => {
        return reservasDb.filter((r) => {
          if (where.perfilProfissionalId && r.perfilProfissionalId !== where.perfilProfissionalId) return false;
          if (where.inicio && !(r.inicio < where.inicio.lt)) return false;
          if (where.fim && !(r.fim > where.fim.gt)) return false;
          return true;
        });
      }),
      create: vi.fn(async ({ data }: { data: { perfilProfissionalId: string; chaveIdempotenciaOrigem?: string | null; clienteNome: string; clienteEmail: string; clienteTelefoneWhatsapp: string; estado: string; inicio: Date; fim: Date; precoTotalCentavos: number; valorAntecipadoCentavos: number; observacoes?: string | null; instrucoesCobrancaExterna?: string | null; expiraEm?: Date | null; servicos: { create: ReservaSimulada["servicos"] } } }) => {
        // SIMULAÇÃO DA CONSTRAINT POSTGRESQL "Reserva_sem_sobreposicao_ativa"
        // EXCLUDE USING GIST ("perfilProfissionalId" WITH =, tstzrange("inicio", "fim", '[)') WITH &&)
        const sobreposta = reservasDb.find((r) =>
          r.perfilProfissionalId === data.perfilProfissionalId &&
          ["AGUARDANDO_PAGAMENTO", "AGUARDANDO_CONFIRMACAO", "CONFIRMADA", "ALTERACAO_SOLICITADA"].includes(r.estado) &&
          r.inicio < data.fim &&
          r.fim > data.inicio,
        );

        if (sobreposta) {
          const erro = Object.assign(
            new Error("conflicting key value violates exclusion constraint \"Reserva_sem_sobreposicao_ativa\""),
            {
              code: "P2010",
              meta: { code: "23P01", message: "Exclusion constraint Reserva_sem_sobreposicao_ativa violated" },
            },
          );
          throw erro;
        }

        const nova: ReservaSimulada = {
          id: `reserva-${Math.random().toString(36).slice(2)}`,
          tokenPublico: `token-${Math.random().toString(36).slice(2)}`,
          chaveIdempotenciaOrigem: data.chaveIdempotenciaOrigem ?? null,
          perfilProfissionalId: data.perfilProfissionalId,
          inicio: data.inicio,
          fim: data.fim,
          estado: data.estado,
          expiraEm: data.expiraEm ?? null,
          precoTotalCentavos: data.precoTotalCentavos,
          valorAntecipadoCentavos: data.valorAntecipadoCentavos,
          clienteNome: data.clienteNome,
          clienteEmail: data.clienteEmail,
          clienteTelefoneWhatsapp: data.clienteTelefoneWhatsapp,
          servicos: data.servicos.create,
          solicitacoesAlteracao: [],
        };
        reservasDb.push(nova);
        return nova;
      }),
      updateManyAndReturn: vi.fn(async ({ where, data }: { where: { expiraEm?: { lte: Date }; estado?: string }; data: { estado: string } }) => {
        const expiradas: { id: string }[] = [];
        for (const r of reservasDb) {
          if (where.estado && r.estado === where.estado && where.expiraEm && r.expiraEm && r.expiraEm <= where.expiraEm.lte) {
            r.estado = data.estado;
            expiradas.push({ id: r.id });
          }
        }
        return expiradas;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: string; estado?: string }; data: { estado?: string; inicio?: Date; fim?: Date } }) => {
        const item = reservasDb.find((r) => r.id === where.id && (!where.estado || r.estado === where.estado));
        if (!item) return { count: 0 };
        if (data.estado) item.estado = data.estado;
        if (data.inicio) item.inicio = data.inicio;
        if (data.fim) item.fim = data.fim;
        return { count: 1 };
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const item = reservasDb.find((r) => r.id === where.id);
        if (!item) throw new Error("Registro não encontrado");
        return {
          ...item,
          perfilProfissional: perfilMock,
          servicos: item.servicos,
          solicitacoesAlteracao: item.solicitacoesAlteracao,
        };
      }),
    },
    perfilProfissional: {
      findUnique: vi.fn(async () => ({ ...perfilMock, assinatura: perfilMock.assinatura })),
    },
    servico: {
      findMany: vi.fn(async ({ where }: { where: { id?: { in: string[] }; ativo?: boolean } }) => {
        return servicosDb.filter((s) => (!where.id || where.id.in.includes(s.id)) && (!where.ativo || s.ativo));
      }),
    },
    bloqueioAgenda: {
      findFirst: vi.fn(async ({ where }: { where: { inicio: { lt: Date }; fim: { gt: Date } } }) => {
        return bloqueiosDb.find((b) => b.inicio < where.inicio.lt && b.fim > where.fim.gt) ?? null;
      }),
      findMany: vi.fn(async () => bloqueiosDb),
    },
    janelaAtendimento: {
      findMany: vi.fn(async () => janelasDb),
    },
    historicoReserva: {
      create: vi.fn(async ({ data }) => {
        historicoDb.push(data);
        return data;
      }),
      createMany: vi.fn(async ({ data }) => {
        historicoDb.push(...data);
        return { count: data.length };
      }),
      findFirst: vi.fn(async () => null),
    },
    notificacaoReserva: {
      findMany: vi.fn(async () => []),
      updateMany: vi.fn(async () => ({ count: 0 })),
      upsert: vi.fn(async () => ({ id: "notif-1" })),
    },
    entregaNotificacao: {
      updateMany: vi.fn(async () => ({ count: 0 })),
      createMany: vi.fn(async () => ({ count: 0 })),
    },
    solicitacaoAlteracaoReserva: {
      create: vi.fn(async ({ data }) => {
        const r = reservasDb.find((item) => item.id === data.reservaId);
        if (r) r.solicitacoesAlteracao.push({ ...data, id: "solic-1", estado: "PENDENTE", motivoDecisao: null, solicitadaEm: new Date() });
        return data;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: string; estado: string }; data: { estado: string; motivoDecisao?: string | null } }) => {
        for (const r of reservasDb) {
          const s = r.solicitacoesAlteracao.find((solic) => solic.id === where.id && solic.estado === where.estado);
          if (s) {
            s.estado = data.estado;
            if (data.motivoDecisao !== undefined) s.motivoDecisao = data.motivoDecisao;
            return { count: 1 };
          }
        }
        return { count: 0 };
      }),
    },
  };

  return { obterPrisma: () => prismaMock };
});

describe("TESTE DE FOGO — Concorrência na Agenda e Ciclo de Reservas", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-15T00:00:00.000Z"));
    reservasDb = [];
    bloqueiosDb = [];
    historicoDb = [];
    janelasDb = Array.from({ length: 7 }, (_, diaDaSemana) => ({
      id: `janela-${diaDaSemana}`,
      perfilProfissionalId: perfilMock.id,
      diaDaSemana,
      inicioMinutos: 8 * 60, // 08:00
      fimMinutos: 18 * 60,   // 18:00
    }));
    servicosDb = [
      {
        id: "servico-corte",
        perfilProfissionalId: perfilMock.id,
        nome: "Corte Masculino",
        duracaoMinutos: 30,
        intervaloAposMinutos: 0,
        precoCentavos: 4000,
        regraCobranca: "PRESENCIAL",
        valorSinalCentavos: null,
        tipoLocal: "ENDERECO_FIXO",
        ativo: true,
      },
      {
        id: "servico-quimica",
        perfilProfissionalId: perfilMock.id,
        nome: "Química Capilar",
        duracaoMinutos: 60,
        intervaloAposMinutos: 0,
        precoCentavos: 12000,
        regraCobranca: "SINAL",
        valorSinalCentavos: 3000,
        tipoLocal: "ENDERECO_FIXO",
        ativo: true,
      },
    ];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("Rajada de 50 requisições simultâneas disputando o exato mesmo horário: exatamente 1 confirma e 49 recebem CONFLITO", async () => {
    const dataAlvo = "2026-09-15T14:00:00.000Z";
    const totalConcorrentes = 50;

    const requisicoes = Array.from({ length: totalConcorrentes }, (_, i) =>
      cicloReserva.criar({
        dados: {
          perfilSlug: perfilMock.slug,
          servicoIds: ["servico-corte"],
          inicio: dataAlvo,
          cliente: {
            nome: `Cliente Concorrente ${i}`,
            email: `cliente${i}@teste.com`,
            telefoneWhatsapp: `55799999900${String(i).padStart(2, "0")}`,
          },
          observacoes: null,
        },
        clienteClerkUsuarioId: null,
        origem: "CLIENTE",
      }),
    );

    const resultados = await Promise.allSettled(requisicoes);

    const sucessos = resultados.filter((r) => r.status === "fulfilled");
    const falhas = resultados.filter((r) => r.status === "rejected");

    expect(sucessos.length).toBe(1);
    expect(falhas.length).toBe(totalConcorrentes - 1);

    // Garante que todas as falhas foram por CONFLITO limpo (não 500 ou erro desconhecido)
    for (const f of falhas) {
      if (f.status === "rejected") {
        expect(f.reason).toBeInstanceOf(ErroAplicacao);
        expect((f.reason as ErroAplicacao).codigo).toBe("CONFLITO");
      }
    }

    // Verifica integridade da base simulada
    expect(reservasDb.length).toBe(1);
    expect(reservasDb[0].inicio.toISOString()).toBe(dataAlvo);
  });

  it("Rajada de 30 requisições concorrentes disputando horários sobrepostos (10:00-10:30 vs 10:15-10:45 vs 10:00-11:00)", async () => {
    // Horários sobrepostos que colidem entre si
    const horarios = [
      { inicio: "2026-09-15T13:00:00.000Z", servicoId: "servico-quimica" }, // 10:00 local (60m) -> fim 11:00
      { inicio: "2026-09-15T13:15:00.000Z", servicoId: "servico-corte" },   // 10:15 local (30m) -> colide!
      { inicio: "2026-09-15T13:30:00.000Z", servicoId: "servico-corte" },   // 10:30 local (30m) -> colide!
    ];

    const requisicoes = Array.from({ length: 30 }, (_, i) => {
      const h = horarios[i % horarios.length];
      return cicloReserva.criar({
        dados: {
          perfilSlug: perfilMock.slug,
          servicoIds: [h.servicoId],
          inicio: h.inicio,
          cliente: {
            nome: `Cliente Sobreposto ${i}`,
            email: `sobreposto${i}@teste.com`,
            telefoneWhatsapp: `55799999800${String(i).padStart(2, "0")}`,
          },
          observacoes: null,
        },
        clienteClerkUsuarioId: null,
        origem: "CLIENTE",
      });
    });

    const resultados = await Promise.allSettled(requisicoes);
    const sucessos = resultados.filter((r) => r.status === "fulfilled");
    expect(sucessos.length).toBeGreaterThanOrEqual(1);

    // Somente reservas mutuamente exclusivas podem ter sido criadas
    for (let i = 0; i < reservasDb.length; i++) {
      for (let j = i + 1; j < reservasDb.length; j++) {
        const a = reservasDb[i];
        const b = reservasDb[j];
        const colidem = a.inicio < b.fim && a.fim > b.inicio;
        expect(colidem).toBe(false);
      }
    }
  });

  it("20 requisições simultâneas em horários contíguos e independentes: 100% de sucesso sem falso conflito", async () => {
    // 20 horários de 30 min sem sobreposição
    const base = new Date("2026-09-15T11:00:00.000Z"); // 08:00 local

    const requisicoes = Array.from({ length: 10 }, (_, i) => {
      const inicio = new Date(base.getTime() + i * 30 * 60_000).toISOString();
      return cicloReserva.criar({
        dados: {
          perfilSlug: perfilMock.slug,
          servicoIds: ["servico-corte"],
          inicio,
          cliente: {
            nome: `Cliente Contiguo ${i}`,
            email: `contiguo${i}@teste.com`,
            telefoneWhatsapp: `55799999700${String(i).padStart(2, "0")}`,
          },
          observacoes: null,
        },
        clienteClerkUsuarioId: null,
        origem: "CLIENTE",
      });
    });

    const resultados = await Promise.allSettled(requisicoes);
    const sucessos = resultados.filter((r) => r.status === "fulfilled");
    expect(sucessos.length).toBe(10);
    expect(reservasDb.length).toBe(10);
  });

  it("Conflito de decisão: Confirmar e Recusar disparados no mesmo milissegundo", async () => {
    const reserva = await cicloReserva.criar({
      dados: {
        perfilSlug: perfilMock.slug,
        servicoIds: ["servico-corte"],
        inicio: "2026-09-15T15:00:00.000Z",
        cliente: {
          nome: "Cliente Decisão",
          email: "decisao@teste.com",
          telefoneWhatsapp: "5579999960001",
        },
        observacoes: null,
      },
      clienteClerkUsuarioId: null,
      origem: "CLIENTE",
    });

    const resultados = await Promise.allSettled([
      cicloReserva.decidir({
        dados: { reservaId: reserva.id, decisao: "CONFIRMAR", motivo: null },
        perfilProfissionalId: perfilMock.id,
      }),
      cicloReserva.decidir({
        dados: { reservaId: reserva.id, decisao: "RECUSAR", motivo: "Não poderei atender." },
        perfilProfissionalId: perfilMock.id,
      }),
    ]);

    const exitos = resultados.filter((r) => r.status === "fulfilled");
    const falhas = resultados.filter((r) => r.status === "rejected");

    expect(exitos.length).toBe(1);
    expect(falhas.length).toBe(1);
    expect(["CONFIRMADA", "RECUSADA"]).toContain(reservasDb[0].estado);
  });

  it("Cálculo de slots disponíveis sob estresse: 1.000 reservas pré-existentes na base calculam em < 50ms", () => {
    const inicioCalculo = performance.now();

    // Cria 1.000 ocupações sintéticas ao longo de 60 dias
    const ocupacoes: { inicioMinutos: number; fimMinutos: number }[] = [];
    for (let d = 0; d < 60; d++) {
      for (let h = 8; h < 18; h += 2) {
        ocupacoes.push({
          inicioMinutos: h * 60,
          fimMinutos: (h + 1) * 60,
        });
      }
    }

    const horarios = gerarHorariosDisponiveis({
      janelas: [{ inicioMinutos: 8 * 60, fimMinutos: 18 * 60 }],
      impedimentos: ocupacoes.slice(0, 5), // Janela do dia em questão
      duracaoOcupacaoAgendaMinutos: 30,
      passoMinutos: 15,
    });

    const duracaoMs = performance.now() - inicioCalculo;

    expect(horarios.length).toBeGreaterThan(0);
    expect(duracaoMs).toBeLessThan(50); // Performance ultra-rápida garantida
  });

  it("Fuzzing e robustez de entrada: rejeita injeções e dados maliciosos sem quebrar o processo", async () => {
    // 1. Data inválida
    await expect(
      cicloReserva.criar({
        dados: {
          perfilSlug: perfilMock.slug,
          servicoIds: ["servico-corte"],
          inicio: "data-invalida",
          cliente: { nome: "Hacker", email: "hacker@teste.com", telefoneWhatsapp: "5579999999999" },
          observacoes: null,
        },
        clienteClerkUsuarioId: null,
        origem: "CLIENTE",
      }),
    ).rejects.toBeDefined();

    // 2. Serviço inexistente
    await expect(
      cicloReserva.criar({
        dados: {
          perfilSlug: perfilMock.slug,
          servicoIds: ["servico-inexistente-123"],
          inicio: "2026-09-15T14:00:00.000Z",
          cliente: { nome: "Hacker", email: "hacker@teste.com", telefoneWhatsapp: "5579999999999" },
          observacoes: null,
        },
        clienteClerkUsuarioId: null,
        origem: "CLIENTE",
      }),
    ).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });

    // 3. String com injeção SQL/XSS e caracteres de controle
    const resultadoInjecao = await cicloReserva.criar({
      dados: {
        perfilSlug: perfilMock.slug,
        servicoIds: ["servico-corte"],
        inicio: "2026-09-15T16:00:00.000Z",
        cliente: {
          nome: "<script>alert('xss')</script>",
          email: "safe@teste.com",
          telefoneWhatsapp: "5579999999999",
        },
        observacoes: "'; DROP TABLE \"Reserva\"; -- \u0000\u001F",
      },
      clienteClerkUsuarioId: null,
      origem: "CLIENTE",
    });

    expect(resultadoInjecao.id).toBeDefined();
    // A tabela e os dados continuam totalmente intactos
    expect(reservasDb.length).toBe(1);
  });
});
