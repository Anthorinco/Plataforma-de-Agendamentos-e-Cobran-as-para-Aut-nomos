import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/webhooks/mercadopago/route";
import { processarAtualizacaoAssinaturaMercadoPago } from "@/modulos/assinaturas/processar-atualizacao-mercadopago";

const mpWebhookSecret = "whsec_mp_teste_super_seguro_123456789";

type EventoMercadoPagoSimulado = {
  id: string;
  acao: string;
  tipo: string;
  objetoId: string | null;
  criadoMercadoPagoEm: Date;
  estado: "RECEBIDO" | "PROCESSANDO" | "PROCESSADO" | "IGNORADO" | "FALHOU";
  tentativas: number;
  bloqueadoAte: Date | null;
  processadoEm: Date | null;
};

type AssinaturaSimulada = {
  id: string;
  perfilProfissionalId: string;
  mercadoPagoPayerId: string | null;
  mercadoPagoPreapprovalId: string | null;
  estado: "TESTE_ATIVO" | "ATIVA" | "PAGAMENTO_ATRASADO" | "CANCELAMENTO_AGENDADO" | "INATIVA";
  fimPeriodoAtual: Date | null;
  ultimoEventoMercadoPagoId: string | null;
  ultimoEventoMercadoPagoCriadoEm: Date | null;
};

let eventosMpDb: EventoMercadoPagoSimulado[] = [];
let assinaturasDb: AssinaturaSimulada[] = [];

vi.mock("@/compartilhado/mercadopago", () => ({
  validarAssinaturaWebhookMercadoPago: (params: {
    xSignature: string | null;
    xRequestId: string | null;
    dataId: string;
    secret: string;
  }) => {
    if (!params.xSignature || !params.secret) return false;
    const partes = params.xSignature.split(",").reduce<Record<string, string>>((acc, item) => {
      const [chave, valor] = item.split("=");
      if (chave && valor) acc[chave.trim()] = valor.trim();
      return acc;
    }, {});
    const ts = partes["ts"];
    const v1 = partes["v1"];
    if (!ts || !v1) return false;

    const manifest = params.xRequestId
      ? `id:${params.dataId};request-id:${params.xRequestId};ts:${ts};`
      : `id:${params.dataId};ts:${ts};`;

    const esperado = createHmac("sha256", params.secret).update(manifest).digest("hex");
    return v1 === esperado;
  },
  normalizarEventoAssinaturaMercadoPago: async (preapprovalId: string, eventoId: string) => {
    const assinatura = assinaturasDb.find((a) => a.mercadoPagoPreapprovalId === preapprovalId);
    if (!assinatura) {
      return {
        eventoId,
        eventoCriadoEm: new Date(),
        perfilProfissionalId: null,
        mercadoPagoPayerId: "payer_default",
        mercadoPagoPreapprovalId: preapprovalId,
        estado: "ATIVA" as const,
        fimPeriodoAtual: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        planoId: null,
        valorFaturaCentavos: 3990,
        moedaFatura: "BRL",
        valorRecorrenciaCentavos: 3990,
        moedaRecorrencia: "BRL",
        frequenciaRecorrencia: 1,
        tipoFrequenciaRecorrencia: "months",
      };
    }
    return {
      eventoId,
      eventoCriadoEm: new Date(),
      perfilProfissionalId: assinatura.perfilProfissionalId,
      mercadoPagoPayerId: assinatura.mercadoPagoPayerId,
      mercadoPagoPreapprovalId: preapprovalId,
      estado: "ATIVA" as const,
      fimPeriodoAtual: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      planoId: null,
      valorFaturaCentavos: 3990,
      moedaFatura: "BRL",
      valorRecorrenciaCentavos: 3990,
      moedaRecorrencia: "BRL",
      frequenciaRecorrencia: 1,
      tipoFrequenciaRecorrencia: "months",
    };
  },
}));

vi.mock("@/compartilhado/prisma", () => {
  const prismaMock = {
    eventoMercadoPagoRecebido: {
      create: vi.fn(async ({ data }: { data: EventoMercadoPagoSimulado }) => {
        const existe = eventosMpDb.find((e) => e.id === data.id);
        if (existe) {
          const erro = Object.assign(new Error("Unique constraint violation"), { code: "P2002" });
          throw erro;
        }
        const novo: EventoMercadoPagoSimulado = {
          id: data.id,
          acao: data.acao ?? "updated",
          tipo: data.tipo ?? "subscription_preapproval",
          objetoId: data.objetoId,
          criadoMercadoPagoEm: data.criadoMercadoPagoEm ?? new Date(),
          estado: data.estado ?? "PROCESSANDO",
          tentativas: data.tentativas ?? 1,
          bloqueadoAte: data.bloqueadoAte ?? null,
          processadoEm: null,
        };
        eventosMpDb.push(novo);
        return novo;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return eventosMpDb.find((e) => e.id === where.id) ?? null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Partial<EventoMercadoPagoSimulado> }) => {
        const item = eventosMpDb.find((e) => e.id === where.id);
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
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<EventoMercadoPagoSimulado> }) => {
        const item = eventosMpDb.find((e) => e.id === where.id);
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
              if (cond.mercadoPagoPreapprovalId && a.mercadoPagoPreapprovalId === cond.mercadoPagoPreapprovalId) return true;
              if (cond.mercadoPagoPayerId && a.mercadoPagoPayerId === cond.mercadoPagoPayerId) return true;
              return false;
            });
          }
          return false;
        }) ?? null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Partial<AssinaturaSimulada> }) => {
        const item = assinaturasDb.find((a) => a.id === where.id);
        if (!item) return { count: 0 };
        const notCond = where.NOT as { ultimoEventoMercadoPagoId?: string } | undefined;
        if (notCond?.ultimoEventoMercadoPagoId && item.ultimoEventoMercadoPagoId === notCond.ultimoEventoMercadoPagoId) {
          return { count: 0 };
        }
        const ordem = (where.AND as Array<{ OR?: Array<{ ultimoEventoMercadoPagoCriadoEm?: { lte?: Date } }> }> | undefined)?.[0]?.OR?.[1]?.ultimoEventoMercadoPagoCriadoEm?.lte;
        if (ordem && item.ultimoEventoMercadoPagoCriadoEm && item.ultimoEventoMercadoPagoCriadoEm > ordem) {
          return { count: 0 };
        }
        if (Array.isArray(where.OR)) {
          const aceito = where.OR.some((c: unknown) => {
            const cond = c as Record<string, unknown>;
            if (cond.mercadoPagoPreapprovalId === null && item.mercadoPagoPreapprovalId === null) return true;
            if (cond.mercadoPagoPreapprovalId === item.mercadoPagoPreapprovalId) return true;
            if (cond.ultimoEventoMercadoPagoCriadoEm === null && item.ultimoEventoMercadoPagoCriadoEm === null) return true;
            const ultCond = cond.ultimoEventoMercadoPagoCriadoEm as { lte?: Date } | undefined;
            if (ultCond?.lte && (!item.ultimoEventoMercadoPagoCriadoEm || item.ultimoEventoMercadoPagoCriadoEm <= ultCond.lte)) {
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

function criarRequisicaoMercadoPago(evento: { id: string | number; data?: { id?: string } }, corpoCustom?: string) {
  const corpo = corpoCustom ?? JSON.stringify(evento);
  const dataId = evento.data?.id ?? String(evento.id);
  const timestamp = Math.floor(Date.now() / 1000);
  const requestId = "req_teste_123";
  const manifest = `id:${dataId};request-id:${requestId};ts:${timestamp};`;
  const hash = createHmac("sha256", mpWebhookSecret)
    .update(manifest)
    .digest("hex");
  const assinatura = `ts=${timestamp},v1=${hash}`;

  return new Request("https://app.teste.com/api/webhooks/mercadopago", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-signature": assinatura,
      "x-request-id": requestId,
    },
    body: corpo,
  });
}

describe("TESTE DE FOGO — Concorrência e Resiliência no Mercado Pago Webhook", () => {
  beforeEach(() => {
    eventosMpDb = [];
    assinaturasDb = [];
    process.env.MERCADOPAGO_WEBHOOK_SECRET = mpWebhookSecret;
  });

  it("Martelo de Deduplicação: 30 webhooks idênticos concorrentes processam exatamente 1 vez", async () => {
    const eventoId = "evt_mp_concorrente_1";
    const eventoMp = {
      id: eventoId,
      type: "subscription_preapproval",
      action: "updated",
      data: {
        id: "preapproval_123",
      },
    };

    assinaturasDb.push({
      id: "assinatura-1",
      perfilProfissionalId: "perfil-1",
      mercadoPagoPayerId: "payer_123",
      mercadoPagoPreapprovalId: "preapproval_123",
      estado: "TESTE_ATIVO",
      fimPeriodoAtual: null,
      ultimoEventoMercadoPagoId: null,
      ultimoEventoMercadoPagoCriadoEm: null,
    });

    const requisicoes = Array.from({ length: 30 }, () =>
      POST(criarRequisicaoMercadoPago(eventoMp)),
    );

    const respostas = await Promise.all(requisicoes);

    for (const res of respostas) {
      expect([200, 503]).toContain(res.status);
    }

    expect(eventosMpDb.length).toBe(1);
    expect(eventosMpDb[0].id).toBe(eventoId);
    expect(eventosMpDb[0].estado).toBe("PROCESSADO");

    expect(assinaturasDb[0].estado).toBe("ATIVA");
    expect(assinaturasDb[0].ultimoEventoMercadoPagoId).toBe(eventoId);
  });

  it("Rejeição de Eventos Fora de Ordem: evento mais antigo chegado com atraso não regride status recente", async () => {
    const assinatura: AssinaturaSimulada = {
      id: "assinatura-1",
      perfilProfissionalId: "perfil-1",
      mercadoPagoPayerId: "payer_123",
      mercadoPagoPreapprovalId: "preapproval_123",
      estado: "ATIVA",
      fimPeriodoAtual: new Date("2026-10-01T00:00:00Z"),
      ultimoEventoMercadoPagoId: "evt_recente",
      ultimoEventoMercadoPagoCriadoEm: new Date("2026-09-01T12:00:00Z"),
    };
    assinaturasDb.push(assinatura);

    const eventoAtrasado = {
      eventoId: "evt_antigo",
      eventoCriadoEm: new Date("2026-08-31T12:00:00Z"),
      mercadoPagoPayerId: "payer_123",
      mercadoPagoPreapprovalId: "preapproval_123",
      perfilProfissionalId: "perfil-1",
      estado: "INATIVA" as const,
      fimPeriodoAtual: new Date("2026-08-31T00:00:00Z"),
    };

    const processado = await processarAtualizacaoAssinaturaMercadoPago(eventoAtrasado);

    expect(processado).toBe(false);
    expect(assinatura.estado).toBe("ATIVA");
    expect(assinatura.ultimoEventoMercadoPagoId).toBe("evt_recente");
  });

  it("Rajada Concorrente Multi-Tenant: 30 assinaturas de profissionais distintos atualizadas em paralelo", async () => {
    for (let i = 0; i < 30; i++) {
      assinaturasDb.push({
        id: `ass-${i}`,
        perfilProfissionalId: `perfil-${i}`,
        mercadoPagoPayerId: `payer-${i}`,
        mercadoPagoPreapprovalId: `preapp-${i}`,
        estado: "TESTE_ATIVO",
        fimPeriodoAtual: null,
        ultimoEventoMercadoPagoId: null,
        ultimoEventoMercadoPagoCriadoEm: null,
      });
    }

    const requisicoes = Array.from({ length: 30 }, (_, i) => {
      const evento = {
        id: `evt-multi-${i}`,
        type: "subscription_preapproval",
        action: "updated",
        data: {
          id: `preapp-${i}`,
        },
      };
      return POST(criarRequisicaoMercadoPago(evento));
    });

    const respostas = await Promise.all(requisicoes);

    for (const res of respostas) {
      expect(res.status).toBe(200);
    }

    expect(assinaturasDb.every((a) => a.estado === "ATIVA")).toBe(true);
    expect(eventosMpDb.length).toBe(30);
  });

  it("Proteção contra Assinatura Adulterada e Payload Excessivo (> 256KB)", async () => {
    const reqInvalida = new Request("https://app.teste.com/api/webhooks/mercadopago", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-signature": "ts=123,v1=hash_adulterado",
      },
      body: JSON.stringify({ id: "evt_1", data: { id: "preapp_1" } }),
    });

    const resInvalida = await POST(reqInvalida);
    expect(resInvalida.status).toBe(400);

    const payloadGigante = "x".repeat(300_000);
    const reqGigante = new Request("https://app.teste.com/api/webhooks/mercadopago", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-signature": "ts=123,v1=hash",
      },
      body: payloadGigante,
    });

    const resGigante = await POST(reqGigante);
    expect(resGigante.status).toBe(413);
  });
});
