import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/webhooks/stripe/route";
import { processarAtualizacaoAssinaturaStripe } from "@/modulos/assinaturas/processar-atualizacao-stripe";

const stripeWebhookSecret = "whsec_teste_segredo_stripe_super_seguro_123456789";

type EventoStripeSimulado = {
  id: string;
  tipo: string;
  objetoId: string | null;
  criadoStripeEm: Date;
  estado: "RECEBIDO" | "PROCESSANDO" | "PROCESSADO" | "IGNORADO" | "FALHOU";
  tentativas: number;
  bloqueadoAte: Date | null;
  processadoEm: Date | null;
};

type AssinaturaSimulada = {
  id: string;
  perfilProfissionalId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  estado: "TESTE_ATIVO" | "ATIVA" | "PAGAMENTO_ATRASADO" | "CANCELAMENTO_AGENDADO" | "INATIVA";
  fimPeriodoAtual: Date | null;
  ultimoEventoStripeId: string | null;
  ultimoEventoStripeCriadoEm: Date | null;
};

let eventosStripeDb: EventoStripeSimulado[] = [];
let assinaturasDb: AssinaturaSimulada[] = [];

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

vi.mock("@/compartilhado/stripe", () => ({
  obterStripe: () => ({}),
  construirEventoStripe: (corpo: string, assinatura: string | null) => {
    if (!assinatura) {
      throw new ErroAplicacao("DADOS_INVALIDOS", "Assinatura ausente");
    }
    const [tPart, vPart] = assinatura.split(",");
    const timestamp = tPart?.replace("t=", "");
    const hash = vPart?.replace("v1=", "");
    const esperado = createHmac("sha256", stripeWebhookSecret)
      .update(`${timestamp}.${corpo}`)
      .digest("hex");

    if (hash !== esperado) {
      throw new ErroAplicacao("DADOS_INVALIDOS", "Assinatura inválida");
    }

    return JSON.parse(corpo);
  },
  normalizarEventoAssinaturaStripe: async (evento: {
    id: string;
    type: string;
    created: number;
    data: {
      object: {
        id: string;
        customer: string;
        status: string;
        current_period_end: number;
        metadata?: { perfilProfissionalId?: string };
      };
    };
  }) => {
    if (evento.type.startsWith("customer.subscription.")) {
      return {
        eventoId: evento.id,
        eventoCriadoEm: new Date(evento.created * 1000),
        stripeCustomerId: evento.data.object.customer,
        stripeSubscriptionId: evento.data.object.id,
        perfilProfissionalId: evento.data.object.metadata?.perfilProfissionalId ?? null,
        estado: evento.data.object.status === "active" ? "ATIVA" : "INATIVA",
        fimPeriodoAtual: new Date(evento.data.object.current_period_end * 1000),
      };
    }
    return null;
  },
}));

vi.mock("@/compartilhado/prisma", () => {
  const prismaMock = {
    eventoStripeRecebido: {
      create: vi.fn(async ({ data }: { data: EventoStripeSimulado }) => {
        const existe = eventosStripeDb.find((e) => e.id === data.id);
        if (existe) {
          const erro = Object.assign(new Error("Unique constraint violation"), { code: "P2002" });
          throw erro;
        }
        const novo: EventoStripeSimulado = {
          id: data.id,
          tipo: data.tipo,
          objetoId: data.objetoId,
          criadoStripeEm: data.criadoStripeEm,
          estado: data.estado ?? "PROCESSANDO",
          tentativas: data.tentativas ?? 1,
          bloqueadoAte: data.bloqueadoAte ?? null,
          processadoEm: null,
        };
        eventosStripeDb.push(novo);
        return novo;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return eventosStripeDb.find((e) => e.id === where.id) ?? null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Partial<EventoStripeSimulado> }) => {
        const item = eventosStripeDb.find((e) => e.id === where.id);
        if (!item) return { count: 0 };
        const agora = new Date();
        if (Array.isArray(where.OR)) {
          const aceito = where.OR.some((c: unknown) => {
            const cond = c as Record<string, unknown>;
            const estadoCond = cond.estado as { in?: string[] } | undefined;
            if (estadoCond?.in && estadoCond.in.includes(item.estado)) return true;
            const bloqCond = cond.bloqueadoAte as { lte?: Date } | undefined;
            if (cond.estado === item.estado && bloqCond?.lte && item.bloqueadoAte && item.bloqueadoAte <= agora) return true;
            return false;
          });
          if (!aceito) return { count: 0 };
        }
        Object.assign(item, data);
        return { count: 1 };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<EventoStripeSimulado> }) => {
        const item = eventosStripeDb.find((e) => e.id === where.id);
        if (!item) throw new Error("Evento não encontrado");
        Object.assign(item, data);
        return item;
      }),
    },
    assinatura: {
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        return assinaturasDb.find((a) => {
          if (Array.isArray(where.OR)) {
            return where.OR.some((c: unknown) => {
              const cond = c as Record<string, unknown>;
              if (cond.perfilProfissionalId && a.perfilProfissionalId === cond.perfilProfissionalId) return true;
              if (cond.stripeSubscriptionId && a.stripeSubscriptionId === cond.stripeSubscriptionId) return true;
              if (cond.stripeCustomerId && a.stripeCustomerId === cond.stripeCustomerId) return true;
              return false;
            });
          }
          return false;
        }) ?? null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Partial<AssinaturaSimulada> }) => {
        const item = assinaturasDb.find((a) => a.id === where.id);
        if (!item) return { count: 0 };
        // Verificação de evento repetido
        const notCond = where.NOT as { ultimoEventoStripeId?: string } | undefined;
        if (notCond?.ultimoEventoStripeId && item.ultimoEventoStripeId === notCond.ultimoEventoStripeId) {
          return { count: 0 };
        }
        // Verificação de ordem cronológica (não sobrescrever com evento mais antigo)
        if (Array.isArray(where.OR)) {
          const aceito = where.OR.some((c: unknown) => {
            const cond = c as Record<string, unknown>;
            if (cond.ultimoEventoStripeCriadoEm === null && item.ultimoEventoStripeCriadoEm === null) return true;
            const ultCond = cond.ultimoEventoStripeCriadoEm as { lte?: Date } | undefined;
            if (ultCond?.lte && (!item.ultimoEventoStripeCriadoEm || item.ultimoEventoStripeCriadoEm <= ultCond.lte)) {
              return true;
            }
            return false;
          });
          if (!aceito) return { count: 0 };
        }
        Object.assign(item, data);
        return { count: 1 };
      }),
    },
  };
  return { obterPrisma: () => prismaMock };
});

function criarRequisicaoStripe(evento: unknown, corpoCustom?: string) {
  const corpo = corpoCustom ?? JSON.stringify(evento);
  const timestamp = Math.floor(Date.now() / 1000);
  const hash = createHmac("sha256", stripeWebhookSecret)
    .update(`${timestamp}.${corpo}`)
    .digest("hex");
  const assinatura = `t=${timestamp},v1=${hash}`;

  return new Request("https://app.teste.com/api/webhooks/stripe", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": assinatura,
    },
    body: corpo,
  });
}

describe("TESTE DE FOGO — Concorrência e Resiliência no Stripe Webhook", () => {
  beforeEach(() => {
    eventosStripeDb = [];
    assinaturasDb = [];
    process.env.STRIPE_WEBHOOK_SECRET = stripeWebhookSecret;
  });

  it("Martelo de Deduplicação: 30 webhooks idênticos concorrentes processam exatamente 1 vez", async () => {
    const eventoId = "evt_stripe_concorrente_1";
    const eventoStripe = {
      id: eventoId,
      type: "customer.subscription.updated",
      created: 1700000000,
      data: {
        object: {
          id: "sub_123",
          customer: "cus_123",
          status: "active",
          current_period_end: 1702592000,
          metadata: { perfilProfissionalId: "perfil-1" },
        },
      },
    };

    assinaturasDb.push({
      id: "assinatura-1",
      perfilProfissionalId: "perfil-1",
      stripeCustomerId: "cus_123",
      stripeSubscriptionId: "sub_123",
      estado: "TESTE_ATIVO",
      fimPeriodoAtual: null,
      ultimoEventoStripeId: null,
      ultimoEventoStripeCriadoEm: null,
    });

    const requisicoes = Array.from({ length: 30 }, () =>
      POST(criarRequisicaoStripe(eventoStripe)),
    );

    const respostas = await Promise.all(requisicoes);

    for (const res of respostas) {
      expect([200, 503]).toContain(res.status);
    }

    // Exatamente 1 evento registrado
    expect(eventosStripeDb.length).toBe(1);
    expect(eventosStripeDb[0].id).toBe(eventoId);
    expect(eventosStripeDb[0].estado).toBe("PROCESSADO");

    // Assinatura foi ativada
    expect(assinaturasDb[0].estado).toBe("ATIVA");
    expect(assinaturasDb[0].ultimoEventoStripeId).toBe(eventoId);
  });

  it("Rejeição de Eventos Fora de Ordem: evento mais antigo chegado com atraso não regride status recente", async () => {
    const assinatura: AssinaturaSimulada = {
      id: "assinatura-1",
      perfilProfissionalId: "perfil-1",
      stripeCustomerId: "cus_123",
      stripeSubscriptionId: "sub_123",
      estado: "ATIVA",
      fimPeriodoAtual: new Date("2026-10-01T00:00:00Z"),
      ultimoEventoStripeId: "evt_recente",
      ultimoEventoStripeCriadoEm: new Date("2026-09-01T12:00:00Z"), // T=recente
    };
    assinaturasDb.push(assinatura);

    // Evento antigo timestamped 1 dia antes
    const eventoAtrasado = {
      eventoId: "evt_antigo",
      eventoCriadoEm: new Date("2026-08-31T12:00:00Z"), // Mais antigo!
      stripeCustomerId: "cus_123",
      stripeSubscriptionId: "sub_123",
      perfilProfissionalId: "perfil-1",
      estado: "INATIVA" as const, // Tentaria desativar
      fimPeriodoAtual: new Date("2026-08-31T00:00:00Z"),
    };

    const processado = await processarAtualizacaoAssinaturaStripe(eventoAtrasado);

    // Deve ser ignorado com retorno false
    expect(processado).toBe(false);
    // O estado permanece inalterado (ATIVA)
    expect(assinatura.estado).toBe("ATIVA");
    expect(assinatura.ultimoEventoStripeId).toBe("evt_recente");
  });

  it("Rajada Concorrente Multi-Tenant: 30 assinaturas de profissionais distintos atualizadas em paralelo", async () => {
    for (let i = 0; i < 30; i++) {
      assinaturasDb.push({
        id: `ass-${i}`,
        perfilProfissionalId: `perfil-${i}`,
        stripeCustomerId: `cus-${i}`,
        stripeSubscriptionId: `sub-${i}`,
        estado: "TESTE_ATIVO",
        fimPeriodoAtual: null,
        ultimoEventoStripeId: null,
        ultimoEventoStripeCriadoEm: null,
      });
    }

    const requisicoes = Array.from({ length: 30 }, (_, i) => {
      const evento = {
        id: `evt-multi-${i}`,
        type: "customer.subscription.updated",
        created: 1700000000 + i,
        data: {
          object: {
            id: `sub-${i}`,
            customer: `cus-${i}`,
            status: "active",
            current_period_end: 1702592000,
            metadata: { perfilProfissionalId: `perfil-${i}` },
          },
        },
      };
      return POST(criarRequisicaoStripe(evento));
    });

    const respostas = await Promise.all(requisicoes);

    for (const res of respostas) {
      expect(res.status).toBe(200);
    }

    // Todas as 30 assinaturas foram ativadas sem cross-talk
    expect(assinaturasDb.every((a) => a.estado === "ATIVA")).toBe(true);
    expect(eventosStripeDb.length).toBe(30);
  });

  it("Proteção contra Assinatura Adulterada e Payload Excessivo (> 256KB)", async () => {
    // 1. Assinatura inválida
    const reqInvalida = new Request("https://app.teste.com/api/webhooks/stripe", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "stripe-signature": "t=123,v1=hash_adulterado",
      },
      body: JSON.stringify({ id: "evt_1", type: "ping" }),
    });

    const resInvalida = await POST(reqInvalida);
    expect(resInvalida.status).toBe(400);

    // 2. Payload maior que 256KB
    const payloadGigante = "x".repeat(300_000);
    const reqGigante = new Request("https://app.teste.com/api/webhooks/stripe", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "stripe-signature": "t=123,v1=hash",
      },
      body: payloadGigante,
    });

    const resGigante = await POST(reqGigante);
    expect(resGigante.status).toBe(413);
  });
});
