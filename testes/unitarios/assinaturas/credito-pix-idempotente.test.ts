import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AtualizacaoAssinaturaMercadoPago } from "@/compartilhado/mercadopago";
import { PLANO_MENSAL } from "@/modulos/assinaturas/plano";

const dependencias = vi.hoisted(() => ({ obterPrisma: vi.fn() }));
vi.mock("@/compartilhado/prisma", () => ({ obterPrisma: dependencias.obterPrisma }));

import { processarAtualizacaoAssinaturaMercadoPago } from "@/modulos/assinaturas/processar-atualizacao-mercadopago";

describe("crédito Pix entre webhook e consulta", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ["evento-webhook", "payment_123"],
    ["payment_123", "evento-webhook"],
  ])("credita uma única vez na ordem %s → %s", async (primeiro, segundo) => {
    let assinatura = {
      id: "assinatura-1",
      perfilProfissionalId: "perfil-1",
      estado: "ATIVA",
      mercadoPagoPreapprovalId: null,
      fimPeriodoAtual: new Date(Date.now() + 90 * 86_400_000),
      fimTeste: new Date("2020-01-01T00:00:00Z"),
      ultimoEventoMercadoPagoId: null as string | null,
      ultimoEventoMercadoPagoCriadoEm: null as Date | null,
    };
    const periodoInicial = assinatura.fimPeriodoAtual.getTime();
    const recibos = new Map<string, Record<string, unknown>>();
    const banco = {
      assinatura: {
        findFirst: vi.fn(async () => ({ ...assinatura })),
        updateMany: vi.fn(async ({ where, data }: {
          where: {
            NOT?: { ultimoEventoMercadoPagoId: string };
            AND?: { OR?: { ultimoEventoMercadoPagoCriadoEm?: { lte: Date } }[] }[];
          };
          data: Partial<typeof assinatura>;
        }) => {
          if (where.NOT?.ultimoEventoMercadoPagoId === assinatura.ultimoEventoMercadoPagoId) return { count: 0 };
          const limite = where.AND?.[0]?.OR?.[1]?.ultimoEventoMercadoPagoCriadoEm?.lte;
          if (limite && assinatura.ultimoEventoMercadoPagoCriadoEm && assinatura.ultimoEventoMercadoPagoCriadoEm > limite) return { count: 0 };
          assinatura = { ...assinatura, ...data };
          return { count: 1 };
        }),
      },
      eventoMercadoPagoRecebido: {
        findFirst: vi.fn(async ({ where }: { where: { OR: Record<string, unknown>[] } }) => [...recibos.values()].find((recibo) =>
          where.OR.some((filtro: Record<string, unknown>) => Object.entries(filtro).every(([chave, valor]) => recibo[chave] === valor)),
        ) ?? null),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> & { id: string } }) => {
          if (recibos.has(data.id)) throw new Error("recibo duplicado");
          recibos.set(data.id, data);
          return data;
        }),
      },
    };
    const transaction = vi.fn(async (executar: (tx: typeof banco) => Promise<boolean>) => {
      const anterior = { ...assinatura };
      const registrosAnteriores = new Map(recibos);
      try { return await executar(banco); }
      catch (erro) {
        assinatura = anterior;
        recibos.clear();
        for (const [id, valor] of registrosAnteriores) recibos.set(id, valor);
        throw erro;
      }
    });
    dependencias.obterPrisma.mockResolvedValue({ ...banco, $transaction: transaction });
    const pagamento: Omit<AtualizacaoAssinaturaMercadoPago, "eventoId"> = {
      eventoCriadoEm: new Date(),
      perfilProfissionalId: "perfil-1",
      mercadoPagoPayerId: "pagador-1",
      mercadoPagoPreapprovalId: null,
      estado: "ATIVA",
      fimPeriodoAtual: null,
      pagamentoPixId: "123",
      diasAdicionaisPix: 30,
      metodoPagamento: "pix",
      valorFaturaCentavos: PLANO_MENSAL.precoCentavos,
      moedaFatura: "BRL",
    };
    const atualizar = (eventoId: string, dados = pagamento) => processarAtualizacaoAssinaturaMercadoPago({
      ...dados, eventoId,
    });

    expect(await atualizar(primeiro)).toBe(true);
    expect(await atualizar(segundo)).toBe(false);
    expect(assinatura.fimPeriodoAtual.getTime()).toBe(periodoInicial + 30 * 86_400_000);

    // Uma cobrança diferente pode renovar; a anterior continua consumida depois dela.
    expect(await atualizar("evento-outro", { ...pagamento, pagamentoPixId: "456" })).toBe(true);
    expect(await atualizar(segundo)).toBe(false);
    expect(assinatura.fimPeriodoAtual.getTime()).toBe(periodoInicial + 60 * 86_400_000);
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: "Serializable" });

    // Se a gravação do recibo falhar, o crédito também deve ser desfeito.
    banco.eventoMercadoPagoRecebido.create.mockRejectedValueOnce(new Error("falha de gravação"));
    await expect(atualizar("evento-falha", { ...pagamento, pagamentoPixId: "789" })).rejects.toThrow("falha de gravação");
    expect(assinatura.fimPeriodoAtual.getTime()).toBe(periodoInicial + 60 * 86_400_000);

    const maisRecente = new Date(pagamento.eventoCriadoEm.getTime() + 2_000);
    const maisAntigo = new Date(pagamento.eventoCriadoEm.getTime() + 1_000);
    const pixB = { ...pagamento, pagamentoPixId: "B", eventoCriadoEm: maisRecente };
    const pixA = { ...pagamento, pagamentoPixId: "A", eventoCriadoEm: maisAntigo };
    expect(await atualizar("evento-B", pixB)).toBe(true);
    expect(await atualizar("evento-A", pixA)).toBe(true);
    expect(await atualizar("evento-B", pixB)).toBe(false);
    expect(await atualizar("evento-A", pixA)).toBe(false);
    expect(assinatura.fimPeriodoAtual.getTime()).toBe(periodoInicial + 120 * 86_400_000);
    expect(assinatura.ultimoEventoMercadoPagoId).toBe("evento-B");
    expect(assinatura.ultimoEventoMercadoPagoCriadoEm).toEqual(maisRecente);
  });
});
