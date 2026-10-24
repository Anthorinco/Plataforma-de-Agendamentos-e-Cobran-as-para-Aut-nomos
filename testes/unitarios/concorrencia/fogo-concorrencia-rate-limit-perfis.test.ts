import { describe, it, expect, vi, beforeEach } from "vitest";

const dependencias = vi.hoisted(() => ({
  prisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    perfilProfissional: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      upsert: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    assinatura: {
      upsert: vi.fn(),
    },
    avaliacao: {
      groupBy: vi.fn(),
    },
  },
  exigirUsuarioAutenticado: vi.fn(),
  headers: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => dependencias.prisma,
}));

vi.mock("@/compartilhado/autenticacao", () => ({
  exigirUsuarioAutenticado: dependencias.exigirUsuarioAutenticado,
}));

vi.mock("next/headers", () => ({
  headers: dependencias.headers,
}));

vi.mock("next/cache", () => ({
  revalidatePath: dependencias.revalidatePath,
}));

import {
  incrementarContadorPublico,
  obterOrigemConfiavel,
  calcularInicioJanela,
  gerarHashOrigem,
} from "@/compartilhado/limite-publico";
import {
  salvarPerfilProfissionalAction,
  buscarDiretorioAction,
} from "@/modulos/perfis/acoes";

describe("TESTE DE FOGO — Concorrência e Resiliência em Rate Limiting e Perfis", () => {
  const SEGREDO_HMAC = "0123456789abcdef0123456789abcdef0123456789abcdef";

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ORIGEM_HMAC_SECRET = SEGREDO_HMAC;
    dependencias.prisma.avaliacao.groupBy.mockResolvedValue([]);
    dependencias.prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") {
        return arg(dependencias.prisma);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return arg;
    });
  });

  describe("Rate Limiting Atômico sob Rajada de Alta Frequência", () => {
    it("100 requisições simultâneas: exatamente o limite passa e o excedente recebe LIMITE_EXCEDIDO", async () => {
      const LIMITE = 20;
      let contadorAtomic = 0;

      // Mock da query atômica ON CONFLICT DO UPDATE RETURNING quantidade
      dependencias.prisma.$queryRaw.mockImplementation(async () => {
        contadorAtomic += 1;
        return [{ quantidade: contadorAtomic }];
      });

      const hashOrigem = gerarHashOrigem("192.168.1.50", SEGREDO_HMAC);
      const agora = new Date("2026-10-10T14:00:00Z");

      // 100 requisições disparadas no mesmo instante
      const disparos = Array.from({ length: 100 }, () =>
        incrementarContadorPublico({
          acao: "CRIAR_RESERVA",
          origemHash: hashOrigem,
          limite: LIMITE,
          janelaMinutos: 15,
          agora,
        }),
      );

      const resultados = await Promise.allSettled(disparos);

      const sucessos = resultados.filter((r) => r.status === "fulfilled").length;
      const rejeicoes = resultados.filter((r) => r.status === "rejected");

      expect(sucessos).toBe(LIMITE); // Exatamente 20 autorizadas
      expect(rejeicoes.length).toBe(80); // Exatamente 80 bloqueadas

      for (const rejeicao of rejeicoes) {
        if (rejeicao.status === "rejected") {
          expect(rejeicao.reason.message).toContain("Muitas tentativas");
          expect(rejeicao.reason.codigo).toBe("LIMITE_EXCEDIDO");
        }
      }
    });

    it("Transição de Janela Temporal: reinicia contador ao avançar o intervalo de minutos", () => {
      const agora = new Date("2026-10-10T14:14:59Z");
      const proximoMinuto = new Date("2026-10-10T14:15:00Z");

      const janela1 = calcularInicioJanela(agora, 15);
      const janela2 = calcularInicioJanela(proximoMinuto, 15);

      expect(janela1.toISOString()).toBe("2026-10-10T14:00:00.000Z");
      expect(janela2.toISOString()).toBe("2026-10-10T14:15:00.000Z");
      expect(janela1.getTime()).not.toBe(janela2.getTime());
    });

    it("Blindagem contra Spoofing de IP em Obter Origem Confiável", () => {
      // Cenário 1: Spoofing via cabeçalho x-forwarded-for forjado pelo atacante
      const headersVercel = {
        get: (h: string) => {
          if (h === "x-vercel-forwarded-for") return "203.0.113.195, 10.0.0.1";
          if (h === "x-forwarded-for") return "1.1.1.1, 8.8.8.8, 127.0.0.1";
          return null;
        },
      };
      // Vercel / Cloudflare tem precedência prioritária
      expect(obterOrigemConfiavel(headersVercel, "x-vercel-forwarded-for")).toBe("203.0.113.195");

      // Cenário 2: Cloudflare connecting ip
      const headersCF = {
        get: (h: string) => {
          if (h === "cf-connecting-ip") return "198.51.100.42";
          return null;
        },
      };
      expect(obterOrigemConfiavel(headersCF, "cf-connecting-ip")).toBe("198.51.100.42");

      // Cenário 3: Proxy padrão com múltiplos IPs
      const headersProxy = {
        get: (h: string) => {
          if (h === "x-forwarded-for") return "192.168.0.1, 172.16.0.2";
          return null;
        },
      };
      expect(obterOrigemConfiavel(headersProxy, "x-forwarded-for")).toBe("172.16.0.2");
    });
  });

  describe("Concorrência de Slugs e Salvamento de Perfil", () => {
    it("Colisão Concorrente de Slug: o segundo usuário recebe CONFLITO com mensagem clara", async () => {
      const perfilInput = {
        nomePublico: "Dra. Ana Silva",
        slug: "dra-ana-silva",
        categoria: "BARBEARIA",
        biografia: "Atendimento especializado com horário marcado.",
        telefoneWhatsapp: "+5511987654321",
        instagram: null,
        enderecoCompleto: null,
        instrucoesCobrancaExterna: null,
        cidade: "São Paulo",
        estado: "SP",
        fusoHorario: "America/Sao_Paulo",
        antecedenciaMinimaMinutos: 60,
        janelaAgendamentoDias: 30,
      };

      const slugsCadastrados = new Set<string>();

      dependencias.exigirUsuarioAutenticado
        .mockResolvedValueOnce({ clerkUsuarioId: "user-1", fotoUrl: "https://foto1.jpg" })
        .mockResolvedValueOnce({ clerkUsuarioId: "user-2", fotoUrl: "https://foto2.jpg" });

      dependencias.prisma.perfilProfissional.findUnique.mockResolvedValue(null);

      dependencias.prisma.perfilProfissional.upsert.mockImplementation(
        async ({ create }: { create: { slug: string; clerkUsuarioId: string } }) => {
          if (slugsCadastrados.has(create.slug)) {
            // Prisma P2002 Unique constraint failed on the fields: (`slug`)
            const erroPrisma = Object.assign(
              new Error("Unique constraint failed on the fields: (`slug`)"),
              { code: "P2002", meta: { target: ["slug"] } },
            );
            throw erroPrisma;
          }
          slugsCadastrados.add(create.slug);
          return { id: `perfil-${create.clerkUsuarioId}`, ...create };
        },
      );

      dependencias.prisma.assinatura.upsert.mockResolvedValue({});
      dependencias.prisma.perfilProfissional.findUniqueOrThrow.mockResolvedValue({
        id: "perfil-user-1",
        ...perfilInput,
        fotoUrl: "https://foto1.jpg",
        servicos: [],
        janelasAtendimento: [],
        assinatura: null,
      });

      // Dois usuários tentam registrar o mesmo slug concorrentemente
      const [res1, res2] = await Promise.all([
        salvarPerfilProfissionalAction(perfilInput),
        salvarPerfilProfissionalAction(perfilInput),
      ]);

      // O primeiro tem sucesso
      expect(res1.sucesso).toBe(true);
      // O segundo recebe CONFLITO amigável
      expect(res2.sucesso).toBe(false);
      if (!res2.sucesso) {
        expect(res2.erro.codigo).toBe("CONFLITO");
        expect(res2.erro.mensagem).toContain("Já existe um registro com esses dados");
      }
    });
  });

  describe("Desempenho sob Carga de Busca e Filtros de Diretório", () => {
    it("50 buscas simultâneas paginadas com filtros executam em tempo ultra-baixo", async () => {
      // 1.000 perfis no banco simulado
      const totalPerfis = 1000;
      const perfisBanco = Array.from({ length: totalPerfis }, (_, i) => ({
        id: `perfil-${i}`,
        slug: `profissional-${i}`,
        nomePublico: `Profissional ${i}`,
        categoria: i % 2 === 0 ? "Beleza" : "Saúde",
        biografia: `Biografia do profissional ${i}`,
        fotoUrl: null,
        cidade: i % 3 === 0 ? "São Paulo" : "Rio de Janeiro",
        estado: i % 3 === 0 ? "SP" : "RJ",
        servicos: [{ precoCentavos: 10000, regraCobranca: "PRESENCIAL_TOTAL" }],
        avaliacoes: [{ nota: 5 }],
      }));

      dependencias.prisma.perfilProfissional.count.mockResolvedValue(333);
      dependencias.prisma.perfilProfissional.findMany.mockImplementation(
        async ({ skip, take }: { skip: number; take: number }) => {
          return perfisBanco.slice(skip, skip + take);
        },
      );

      // Simula rate limit de busca funcionando
      dependencias.prisma.$queryRaw.mockResolvedValue([{ quantidade: 1 }]);
      dependencias.headers.mockResolvedValue({
        get: () => "127.0.0.1",
      });

      const inicio = performance.now();

      // 50 buscas simultâneas paginadas
      const buscas = Array.from({ length: 50 }, (_, i) =>
        buscarDiretorioAction({
          categoria: "Saúde",
          cidade: "São Paulo",
          busca: null,
          paginacao: {
            pagina: (i % 10) + 1,
            itensPorPagina: 12,
          },
        }),
      );

      const resultados = await Promise.all(buscas);
      const duracaoTotal = performance.now() - inicio;

      expect(resultados.every((r) => r.sucesso)).toBe(true);
      // Todas as 50 buscas devem responder rapidamente
      expect(duracaoTotal).toBeLessThan(1000);
    });
  });
});
