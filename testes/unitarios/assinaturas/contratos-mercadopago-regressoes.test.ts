import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelarAssinaturaMercadoPago,
  criarCheckoutAssinaturaMercadoPago,
  normalizarEventoAssinaturaMercadoPago,
} from "@/compartilhado/mercadopago";

// Contratos registrados na migração Stripe → Mercado Pago do Antigravity.
// A camada HTTP é simulada; o normalizador e o cliente são os de produção.
const recorrencia = { transaction_amount: 39.9, currency_id: "BRL", frequency: 1, frequency_type: "months" };
const assinatura = {
  id: "preapproval-correto", status: "authorized", payer_id: 42,
  external_reference: "perfil-correto", auto_recurring: recorrencia,
  next_payment_date: "2026-11-24T12:00:00Z",
};
const fatura = {
  id: "fatura-correta", preapproval_id: assinatura.id,
  transaction_amount: 39.9, currency_id: "BRL",
  payment: { id: 123, status: "approved" },
};
const http = vi.fn<typeof fetch>();
function resposta(dados: unknown) { return Response.json(dados); }

describe("regressões dos contratos Mercado Pago", () => {
  beforeEach(() => {
    http.mockReset();
    vi.stubGlobal("fetch", http);
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token-sintetico");
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it.each([[3990, 1], [35880, 12]])("cria checkout pending sem plano, valor %i e ciclo %i", async (precoCentavos, frequenciaMeses) => {
    const auto = { ...recorrencia, transaction_amount: precoCentavos / 100, frequency: frequenciaMeses };
    http.mockResolvedValue(resposta({ id: "novo", status: "pending", init_point: "https://checkout.example.invalid/novo", auto_recurring: auto }));
    await expect(criarCheckoutAssinaturaMercadoPago({
      perfilProfissionalId: "perfil", payerEmail: "cliente@example.invalid", motivo: "AgendaJá",
      precoCentavos, frequenciaMeses, urlSucesso: "https://app.example.invalid/retorno",
    })).resolves.toMatchObject({ preapprovalId: "novo" });
    const [url, opcoes] = http.mock.calls[0];
    expect(String(url)).toBe("https://api.mercadopago.com/preapproval");
    const corpo = JSON.parse(String(opcoes?.body));
    expect(corpo).toMatchObject({ status: "pending", payer_email: "cliente@example.invalid", external_reference: "perfil", auto_recurring: auto });
    expect(corpo).not.toHaveProperty("preapproval_plan_id");
  });

  it.each([
    { status: "authorized" }, { auto_recurring: { ...recorrencia, transaction_amount: 29.99 } },
    { auto_recurring: { ...recorrencia, currency_id: "USD" } },
    { auto_recurring: { ...recorrencia, frequency: 12 } }, { init_point: "" },
  ])("recusa checkout cuja resposta diverge da oferta: %j", async (alteracao) => {
    http.mockResolvedValue(resposta({ id: "novo", status: "pending", init_point: "https://checkout.example.invalid", auto_recurring: recorrencia, ...alteracao }));
    await expect(criarCheckoutAssinaturaMercadoPago({ perfilProfissionalId: "perfil", payerEmail: "cliente@example.invalid", motivo: "AgendaJá", precoCentavos: 3990, frequenciaMeses: 1, urlSucesso: "https://app.example.invalid" })).rejects.toMatchObject({ codigo: "INTEGRACAO_INDISPONIVEL" });
  });

  it("envia canceled ao cancelar e exige confirmação do provedor", async () => {
    http.mockResolvedValueOnce(resposta({ status: "canceled" })).mockResolvedValueOnce(resposta({ status: "authorized" }));
    expect(await cancelarAssinaturaMercadoPago("preapproval/correto")).toBe(true);
    expect(http.mock.calls[0][0]).toBe("https://api.mercadopago.com/preapproval/preapproval%2Fcorreto");
    expect(JSON.parse(String(http.mock.calls[0][1]?.body))).toEqual({ status: "canceled" });
    expect(await cancelarAssinaturaMercadoPago("outro")).toBe(false);
  });

  it("resolve authorized_payment pelo ID da fatura e depois pelo preapproval correto", async () => {
    http.mockResolvedValueOnce(resposta(fatura)).mockResolvedValueOnce(resposta(assinatura));
    const resultado = await normalizarEventoAssinaturaMercadoPago("fatura-correta", "evento", "subscription_authorized_payment");
    expect(http.mock.calls.map(([url]) => String(url))).toEqual([
      "https://api.mercadopago.com/authorized_payments/fatura-correta",
      "https://api.mercadopago.com/preapproval/preapproval-correto",
    ]);
    expect(resultado).toMatchObject({ perfilProfissionalId: "perfil-correto", mercadoPagoPreapprovalId: assinatura.id, estado: "ATIVA", valorFaturaCentavos: 3990, fimPeriodoAtual: new Date(assinatura.next_payment_date) });
  });

  it("busca por payment_id e ignora a fatura de outro pagamento", async () => {
    http.mockResolvedValueOnce(resposta({ results: [{ ...fatura, preapproval_id: "errado", payment: { id: 999, status: "approved" } }, fatura] })).mockResolvedValueOnce(resposta(assinatura));
    expect(await normalizarEventoAssinaturaMercadoPago("123", "evento", "payment")).toMatchObject({ mercadoPagoPreapprovalId: assinatura.id, estado: "ATIVA" });
    expect(String(http.mock.calls[0][0])).toMatch(/\/authorized_payments\/search\?payment_id=123$/);
    expect(String(http.mock.calls[1][0])).toMatch(/\/preapproval\/preapproval-correto$/);
  });

  it("authorized sem fatura aprovada não libera acesso", async () => {
    http.mockResolvedValue(resposta(assinatura));
    expect(await normalizarEventoAssinaturaMercadoPago(assinatura.id, "evento")).toMatchObject({ estado: null, fimPeriodoAtual: null });
  });
  it.each(["pending", "rejected", "refunded"])("fatura %s não libera acesso", async (status) => {
    http.mockResolvedValueOnce(resposta({ ...fatura, payment: { id: 123, status } })).mockResolvedValueOnce(resposta(assinatura));
    expect(await normalizarEventoAssinaturaMercadoPago("fatura", "evento", "subscription_authorized_payment")).toMatchObject({ estado: null });
  });
  it("pagamento aprovado sem data de período não inventa acesso", async () => {
    http.mockResolvedValueOnce(resposta(fatura)).mockResolvedValueOnce(resposta({ ...assinatura, next_payment_date: null }));
    await expect(normalizarEventoAssinaturaMercadoPago("fatura", "evento", "subscription_authorized_payment")).rejects.toMatchObject({ codigo: "INTEGRACAO_INDISPONIVEL" });
  });
});
