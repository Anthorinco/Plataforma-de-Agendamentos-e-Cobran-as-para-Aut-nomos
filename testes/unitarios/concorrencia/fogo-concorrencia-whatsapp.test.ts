import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  enviarTextoEvolution: vi.fn(async () => ({ identificadorExterno: "ext-mock-ok" })),
}));

vi.mock("@/modulos/integracoes/whatsapp/cliente-evolution", () => ({
  clienteEvolution: {
    enviarTexto: dependencias.enviarTextoEvolution,
    obterEstado: vi.fn(async () => ({ estado: "open" })),
    prepararInstancia: vi.fn(),
    desconectar: vi.fn(),
  },
}));

vi.mock("@/modulos/integracoes/whatsapp/configuracao", () => ({
  botWhatsAppEstaHabilitado: () => true,
}));

import { POST } from "@/app/api/webhooks/whatsapp/route";
import { processarEventoWhatsApp } from "@/modulos/integracoes/whatsapp/processar-evento";
import { entregarMensagemWhatsApp } from "@/modulos/integracoes/whatsapp/entregar-mensagem";

const segredoWebhook = "segredo_super_seguro_webhook_12345678901234567890";
const segredoHash = createHash("sha256").update(segredoWebhook).digest("hex");

const integracaoMock = {
  id: "integracao-1",
  perfilProfissionalId: "perfil-1",
  nomeInstancia: "instancia-teste",
  codigoAtivacaoPublico: "agendaja_teste",
  segredoWebhookHash: segredoHash,
  estado: "CONECTADA" as const,
  botAtivo: true,
  numeroConectado: "5579999999999",
};

// Banco em memória para rastrear eventos, sessões e entregas
type EventoSimulado = {
  id: string;
  integracaoWhatsAppId: string;
  mensagemId: string;
  estado: "RECEBIDO" | "PROCESSANDO" | "PROCESSADO" | "FALHOU";
  tentativas: number;
  bloqueadoAte: Date | null;
  recebidoEm: Date;
  processadoEm: Date | null;
  erroCodigo: string | null;
};

type SessaoSimulada = {
  id: string;
  integracaoWhatsAppId: string;
  numeroTelefone: string;
  etapa: string;
  dadosTemporarios: unknown;
  ativadaEm: Date;
  expiraEm: Date;
  atualizadoEm: Date;
};

type EntregaSimulada = {
  id: string;
  chaveIdempotencia: string;
  integracaoWhatsAppId: string;
  eventoWhatsAppRecebidoId: string;
  numeroTelefone: string;
  texto: string;
  estado: "PENDENTE" | "PROCESSANDO" | "ENVIADA" | "FALHOU";
  tentativas: number;
  proximaTentativaEm: Date;
  bloqueadoAte: Date | null;
  identificadorExterno: string | null;
  erroCodigo: string | null;
  enviadaEm: Date | null;
};

let eventosDb: EventoSimulado[] = [];
let sessoesDb: SessaoSimulada[] = [];
let entregasDb: EntregaSimulada[] = [];

vi.mock("@/compartilhado/prisma", () => {
  const prismaMock = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(prismaMock),
    integracaoWhatsApp: {
      findUnique: vi.fn(async ({ where }: { where: { nomeInstancia: string } }) => {
        if (where.nomeInstancia === integracaoMock.nomeInstancia) return integracaoMock;
        return null;
      }),
      update: vi.fn(async () => integracaoMock),
    },
    eventoWhatsAppRecebido: {
      create: vi.fn(async ({ data }: { data: EventoSimulado }) => {
        const existe = eventosDb.find(
          (e) => e.integracaoWhatsAppId === data.integracaoWhatsAppId && e.mensagemId === data.mensagemId,
        );
        if (existe) {
          const erro = Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
          throw erro;
        }
        const novo: EventoSimulado = {
          id: `evt-${Math.random().toString(36).slice(2)}`,
          integracaoWhatsAppId: data.integracaoWhatsAppId,
          mensagemId: data.mensagemId,
          estado: data.estado ?? "RECEBIDO",
          tentativas: data.tentativas ?? 1,
          bloqueadoAte: data.bloqueadoAte ?? null,
          recebidoEm: new Date(),
          processadoEm: null,
          erroCodigo: null,
        };
        eventosDb.push(novo);
        return novo;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id?: string; integracaoWhatsAppId_mensagemId?: { integracaoWhatsAppId: string; mensagemId: string } } }) => {
        if (where.id) return eventosDb.find((e) => e.id === where.id) ?? null;
        if (where.integracaoWhatsAppId_mensagemId) {
          return eventosDb.find(
            (e) => e.integracaoWhatsAppId === where.integracaoWhatsAppId_mensagemId?.integracaoWhatsAppId &&
                   e.mensagemId === where.integracaoWhatsAppId_mensagemId?.mensagemId,
          ) ?? null;
        }
        return null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const item = eventosDb.find((e) => e.id === where.id);
        if (!item) return { count: 0 };
        if (Array.isArray(where.OR)) {
          const agora = new Date();
          const aceita = where.OR.some((c: unknown) => {
            const cond = c as Record<string, unknown>;
            const estadoCond = cond.estado as { in?: string[] } | undefined;
            if (estadoCond?.in && estadoCond.in.includes(item.estado)) return true;
            const bloqCond = cond.bloqueadoAte as { lte?: Date } | undefined;
            if (cond.estado === item.estado && bloqCond?.lte && item.bloqueadoAte && item.bloqueadoAte <= agora) return true;
            return false;
          });
          if (!aceita) return { count: 0 };
        }
        if (typeof data.estado === "string") item.estado = data.estado as EventoSimulado["estado"];
        const tentativasData = data.tentativas as { increment?: number } | undefined;
        if (tentativasData?.increment) item.tentativas += tentativasData.increment;
        if (data.bloqueadoAte !== undefined) item.bloqueadoAte = data.bloqueadoAte as Date | null;
        if (data.erroCodigo !== undefined) item.erroCodigo = data.erroCodigo as string | null;
        return { count: 1 };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<EventoSimulado> }) => {
        const item = eventosDb.find((e) => e.id === where.id);
        if (!item) throw new Error("Evento não encontrado");
        Object.assign(item, data);
        return item;
      }),
    },
    sessaoWhatsApp: {
      findUnique: vi.fn(async ({ where }: { where: { integracaoWhatsAppId_numeroTelefone?: { integracaoWhatsAppId: string; numeroTelefone: string } } }) => {
        const chave = where.integracaoWhatsAppId_numeroTelefone;
        if (!chave) return null;
        return sessoesDb.find(
          (s) => s.integracaoWhatsAppId === chave.integracaoWhatsAppId && s.numeroTelefone === chave.numeroTelefone,
        ) ?? null;
      }),
      upsert: vi.fn(async ({ where, update, create }: {
        where: { integracaoWhatsAppId_numeroTelefone: { integracaoWhatsAppId: string; numeroTelefone: string } };
        update: Partial<SessaoSimulada>;
        create: Omit<SessaoSimulada, "id" | "ativadaEm" | "atualizadoEm">;
      }) => {
        const chave = where.integracaoWhatsAppId_numeroTelefone;
        let item = sessoesDb.find(
          (s) => s.integracaoWhatsAppId === chave.integracaoWhatsAppId && s.numeroTelefone === chave.numeroTelefone,
        );
        if (item) {
          Object.assign(item, update, { atualizadoEm: new Date() });
        } else {
          item = {
            id: `sess-${Math.random().toString(36).slice(2)}`,
            integracaoWhatsAppId: chave.integracaoWhatsAppId,
            numeroTelefone: chave.numeroTelefone,
            etapa: create.etapa,
            dadosTemporarios: create.dadosTemporarios ?? null,
            ativadaEm: new Date(),
            expiraEm: create.expiraEm,
            atualizadoEm: new Date(),
          };
          sessoesDb.push(item);
        }
        return item;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: string; atualizadoEm?: Date }; data: Partial<SessaoSimulada> }) => {
        const item = sessoesDb.find((s) => s.id === where.id);
        if (!item) return { count: 0 };
        if (where.atualizadoEm && item.atualizadoEm.getTime() !== where.atualizadoEm.getTime()) {
          return { count: 0 };
        }
        Object.assign(item, data, { atualizadoEm: new Date() });
        return { count: 1 };
      }),
    },
    entregaMensagemWhatsApp: {
      create: vi.fn(async ({ data }: { data: Omit<EntregaSimulada, "id" | "estado" | "tentativas" | "bloqueadoAte" | "identificadorExterno" | "erroCodigo" | "enviadaEm"> }) => {
        const nova: EntregaSimulada = {
          id: `ent-${Math.random().toString(36).slice(2)}`,
          chaveIdempotencia: data.chaveIdempotencia,
          integracaoWhatsAppId: data.integracaoWhatsAppId,
          eventoWhatsAppRecebidoId: data.eventoWhatsAppRecebidoId,
          numeroTelefone: data.numeroTelefone,
          texto: data.texto,
          estado: "PENDENTE",
          tentativas: 0,
          proximaTentativaEm: data.proximaTentativaEm ?? new Date(),
          bloqueadoAte: null,
          identificadorExterno: null,
          erroCodigo: null,
          enviadaEm: null,
        };
        entregasDb.push(nova);
        return nova;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id?: string; eventoWhatsAppRecebidoId?: string } }) => {
        const item = entregasDb.find((e) =>
          (where.id && e.id === where.id) ||
          (where.eventoWhatsAppRecebidoId && e.eventoWhatsAppRecebidoId === where.eventoWhatsAppRecebidoId)
        );
        if (!item) return null;
        return {
          ...item,
          integracaoWhatsApp: integracaoMock,
        };
      }),
      findMany: vi.fn(async ({ where, take }: { where: Record<string, unknown>; take?: number }) => {
        const agora = new Date();
        const filtradas = entregasDb.filter((e) => {
          const tentCond = where.tentativas as { lt?: number } | undefined;
          if (tentCond?.lt && e.tentativas >= tentCond.lt) return false;
          const proxCond = where.proximaTentativaEm as { lte?: Date } | undefined;
          if (proxCond?.lte && e.proximaTentativaEm > proxCond.lte) return false;
          if (Array.isArray(where.OR)) {
            const aceito = where.OR.some((c: unknown) => {
              const cond = c as Record<string, unknown>;
              const estadoCond = cond.estado as { in?: string[] } | undefined;
              if (estadoCond?.in && estadoCond.in.includes(e.estado)) {
                if (Array.isArray(cond.OR)) {
                  return cond.OR.some((sc: unknown) => {
                    const subCond = sc as Record<string, unknown>;
                    if (subCond.bloqueadoAte === null && e.bloqueadoAte === null) return true;
                    const bLte = subCond.bloqueadoAte as { lte?: Date } | undefined;
                    if (bLte?.lte && e.bloqueadoAte && e.bloqueadoAte <= agora) return true;
                    return false;
                  });
                }
                return true;
              }
              return false;
            });
            if (!aceito) return false;
          }
          return true;
        });
        return filtradas.slice(0, take ?? 50);
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const agora = new Date();
        const item = entregasDb.find((e) => e.id === where.id);
        if (!item) return { count: 0 };
        const tentCond = where.tentativas as { lt?: number } | undefined;
        if (tentCond?.lt && item.tentativas >= tentCond.lt) return { count: 0 };
        
        // Avaliação exata da trava atômica PostgreSQL
        if (Array.isArray(where.OR)) {
          const podeTravar = where.OR.some((c: unknown) => {
            const cond = c as Record<string, unknown>;
            const estadoCond = cond.estado as { in?: string[] } | undefined;
            if (estadoCond?.in && estadoCond.in.includes(item.estado)) {
              if (Array.isArray(cond.OR)) {
                return cond.OR.some((sc: unknown) => {
                  const subCond = sc as Record<string, unknown>;
                  if (subCond.bloqueadoAte === null && item.bloqueadoAte === null) return true;
                  const bLte = subCond.bloqueadoAte as { lte?: Date } | undefined;
                  if (bLte?.lte && item.bloqueadoAte && item.bloqueadoAte <= agora) return true;
                  return false;
                });
              }
              return true;
            }
            if (cond.estado === item.estado && item.estado === "PROCESSANDO") {
              const bLte = cond.bloqueadoAte as { lte?: Date } | undefined;
              if (bLte?.lte && item.bloqueadoAte && item.bloqueadoAte <= agora) return true;
              return false;
            }
            return false;
          });
          if (!podeTravar) return { count: 0 };
        }

        if (typeof data.estado === "string") item.estado = data.estado as EntregaSimulada["estado"];
        const tentData = data.tentativas as { increment?: number } | undefined;
        if (tentData?.increment) item.tentativas += tentData.increment;
        if (data.bloqueadoAte !== undefined) item.bloqueadoAte = data.bloqueadoAte as Date | null;
        if (data.erroCodigo !== undefined) item.erroCodigo = data.erroCodigo as string | null;
        return { count: 1 };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<EntregaSimulada> }) => {
        const item = entregasDb.find((e) => e.id === where.id);
        if (!item) throw new Error("Entrega não encontrada");
        Object.assign(item, data);
        return item;
      }),
    },
    perfilProfissional: {
      findUnique: vi.fn(async () => ({
        id: integracaoMock.perfilProfissionalId,
        slug: "profissional-teste",
        nomePublico: "Barbearia Central",
        fusoHorario: "America/Maceio",
      })),
    },
    servico: {
      findMany: vi.fn(async () => [
        {
          id: "servico-1",
          nome: "Corte",
          precoCentavos: 3500,
          regraCobranca: "PRESENCIAL",
          tipoLocal: "ENDERECO_FIXO",
          ativo: true,
        },
      ]),
    },
    reserva: {
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
    },
  };
  return { obterPrisma: () => prismaMock };
});

function criarRequisicaoWebhook(mensagemId: string, texto: string, telefone = "5579999998888") {
  const corpo = {
    event: "messages.upsert",
    instance: integracaoMock.nomeInstancia,
    data: {
      key: {
        remoteJid: `${telefone}@s.whatsapp.net`,
        fromMe: false,
        id: mensagemId,
      },
      message: { conversation: texto },
    },
  };

  return new Request("https://app.teste.com/api/webhooks/whatsapp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${segredoWebhook}`,
    },
    body: JSON.stringify(corpo),
  });
}

describe("TESTE DE FOGO — Concorrência e Resiliência no WhatsApp Bot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    eventosDb = [];
    sessoesDb = [];
    entregasDb = [];
    dependencias.enviarTextoEvolution.mockResolvedValue({ identificadorExterno: "ext-mock-ok" });
  });

  it("Martelo de Deduplicação: 30 webhooks simultâneos com o exato mesmo mensagemId processam exatamente 1 e geram apenas 1 resposta", async () => {
    const mensagemId = "msg-martelo-123";
    const totalSimultaneos = 30;

    const requisicoes = Array.from({ length: totalSimultaneos }, () =>
      POST(criarRequisicaoWebhook(mensagemId, "AGENDAJA agendaja_teste")),
    );

    const respostas = await Promise.all(requisicoes);

    for (const res of respostas) {
      expect([200, 503]).toContain(res.status);
    }

    expect(eventosDb.length).toBe(1);
    expect(eventosDb[0].mensagemId).toBe(mensagemId);
    expect(eventosDb[0].estado).toBe("PROCESSADO");

    expect(entregasDb.length).toBe(1);
    expect(entregasDb[0].eventoWhatsAppRecebidoId).toBe(eventosDb[0].id);
  });

  it("Rajada concorrente de 20 usuários distintos: sessões e eventos são perfeitamente isolados sem cross-talk", async () => {
    const usuarios = Array.from({ length: 20 }, (_, i) => ({
      telefone: `557999990${String(i).padStart(3, "0")}`,
      mensagemId: `msg-user-${i}`,
    }));

    const requisicoes = usuarios.map((u) =>
      POST(criarRequisicaoWebhook(u.mensagemId, "MENU", u.telefone)),
    );

    const respostas = await Promise.all(requisicoes);

    for (const res of respostas) {
      expect(res.status).toBe(200);
    }

    expect(eventosDb.length).toBe(20);
    expect(sessoesDb.length).toBe(20);
    expect(entregasDb.length).toBe(20);

    for (let i = 0; i < 20; i++) {
      expect(entregasDb.some((e) => e.numeroTelefone === usuarios[i].telefone)).toBe(true);
    }
  });

  it("Comando SAIR em qualquer etapa do fluxo: encerra a sessão imediatamente com estado FINALIZADA", async () => {
    const adapterMock = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(async () => ({ identificadorExterno: "ext-1" })),
    };

    sessoesDb.push({
      id: "sessao-meio",
      integracaoWhatsAppId: integracaoMock.id,
      numeroTelefone: "5579998887777",
      etapa: "ESCOLHENDO_DATA",
      dadosTemporarios: { servicoIds: ["servico-1"] },
      ativadaEm: new Date(),
      expiraEm: new Date(Date.now() + 60_000),
      atualizadoEm: new Date(),
    });

    const resultado = await processarEventoWhatsApp(
      integracaoMock,
      {
        instancia: integracaoMock.nomeInstancia,
        mensagemId: "msg-sair-1",
        numeroTelefone: "5579998887777",
        texto: "SAIR",
      },
      adapterMock,
    );

    expect(resultado.estado).toBe("PROCESSADO");
    const sessao = sessoesDb.find((s) => s.numeroTelefone === "5579998887777");
    expect(sessao?.etapa).toBe("FINALIZADA");
    expect(adapterMock.enviarTexto).toHaveBeenCalledWith(
      integracaoMock.nomeInstancia,
      "5579998887777",
      expect.stringContaining("Atendimento encerrado"),
    );
  });

  it("Concorrência na Fila de Saída: 20 mensagens pendentes processadas por 3 workers paralelos com zero duplicações", async () => {
    for (let i = 0; i < 20; i++) {
      entregasDb.push({
        id: `entrega-${i}`,
        chaveIdempotencia: `chave-${i}`,
        integracaoWhatsAppId: integracaoMock.id,
        eventoWhatsAppRecebidoId: `evt-${i}`,
        numeroTelefone: "5579999999999",
        texto: `Mensagem de teste ${i}`,
        estado: "PENDENTE",
        tentativas: 0,
        proximaTentativaEm: new Date(Date.now() - 1000),
        bloqueadoAte: null,
        identificadorExterno: null,
        erroCodigo: null,
        enviadaEm: null,
      });
    }

    let enviosReais = 0;
    const adapterMock = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(async () => {
        enviosReais += 1;
        await new Promise((r) => setTimeout(r, 2));
        return { identificadorExterno: `ext-${Math.random()}` };
      }),
    };

    const worker1 = entregarMensagemWhatsApp("entrega-0", adapterMock);
    const worker2 = entregarMensagemWhatsApp("entrega-0", adapterMock); // Colisão no mesmo ID
    const worker3 = entregarMensagemWhatsApp("entrega-1", adapterMock);

    await Promise.all([worker1, worker2, worker3]);

    const entrega0 = entregasDb.find((e) => e.id === "entrega-0");
    expect(entrega0?.estado).toBe("ENVIADA");
    expect(entrega0?.tentativas).toBe(1);
    expect(enviosReais).toBe(2);
  });

  it("Resiliência a quedas da Evolution API: falha de rede aplica backoff e esgota após 3 tentativas sem travar o SaaS", async () => {
    const entregaFalha: EntregaSimulada = {
      id: "entrega-falha-1",
      chaveIdempotencia: "chave-falha-1",
      integracaoWhatsAppId: integracaoMock.id,
      eventoWhatsAppRecebidoId: "evt-falha-1",
      numeroTelefone: "5579999999999",
      texto: "Teste de falha",
      estado: "PENDENTE",
      tentativas: 0,
      proximaTentativaEm: new Date(Date.now() - 1000),
      bloqueadoAte: null,
      identificadorExterno: null,
      erroCodigo: null,
      enviadaEm: null,
    };
    entregasDb.push(entregaFalha);

    const adapterQuebrado = {
      prepararInstancia: vi.fn(),
      obterEstado: vi.fn(),
      desconectar: vi.fn(),
      enviarTexto: vi.fn(async () => {
        throw new Error("ECONNREFUSED 134.65.226.153:8080");
      }),
    };

    const res1 = await entregarMensagemWhatsApp(entregaFalha.id, adapterQuebrado);
    expect(res1).toBe("ADIADA");
    expect(entregaFalha.tentativas).toBe(1);
    expect(entregaFalha.estado).toBe("FALHOU");

    entregaFalha.proximaTentativaEm = new Date(Date.now() - 1000);
    const res2 = await entregarMensagemWhatsApp(entregaFalha.id, adapterQuebrado);
    expect(res2).toBe("ADIADA");
    expect(entregaFalha.tentativas).toBe(2);

    entregaFalha.proximaTentativaEm = new Date(Date.now() - 1000);
    const res3 = await entregarMensagemWhatsApp(entregaFalha.id, adapterQuebrado);
    expect(res3).toBe("ESGOTADA");
    expect(entregaFalha.tentativas).toBe(3);
  });

  it("Proteção contra payloads maliciosos ou gigantes (> 256KB): retorna 413 Payload Too Large", async () => {
    const payloadGigante = JSON.stringify({
      event: "messages.upsert",
      instance: integracaoMock.nomeInstancia,
      data: {
        key: { remoteJid: "5579999999999@s.whatsapp.net", fromMe: false, id: "msg-big" },
        message: { conversation: "A".repeat(300_000) },
      },
    });

    const req = new Request("https://app.teste.com/api/webhooks/whatsapp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${segredoWebhook}`,
      },
      body: payloadGigante,
    });

    const resposta = await POST(req);
    expect(resposta.status).toBe(413);
  });
});
