import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

export type EstadoAssinaturaSincronizado =
  | "ATIVA"
  | "PAGAMENTO_ATRASADO"
  | "CANCELAMENTO_AGENDADO"
  | "INATIVA";

export type AtualizacaoAssinaturaMercadoPago = Readonly<{
  eventoId: string;
  eventoCriadoEm: Date;
  perfilProfissionalId: string | null;
  mercadoPagoPayerId: string | null;
  mercadoPagoPreapprovalId: string | null;
  estado: EstadoAssinaturaSincronizado | null;
  fimPeriodoAtual: Date | null;
  pagamentoPixId?: string | null;
  diasAdicionaisPix?: number | null;
  metodoPagamento?: "cartao" | "pix";
  planoId?: string | null;
  valorFaturaCentavos?: number | null;
  moedaFatura?: string | null;
  valorRecorrenciaCentavos?: number | null;
  moedaRecorrencia?: string | null;
  frequenciaRecorrencia?: number | null;
  tipoFrequenciaRecorrencia?: string | null;
}>;

export type CriarCheckoutMercadoPagoInput = Readonly<{
  perfilProfissionalId: string;
  payerEmail: string;
  motivo: string;
  precoCentavos: number;
  frequenciaMeses: number;
  urlSucesso: string;
}>;

export type CriarPagamentoPixInput = Readonly<{
  perfilProfissionalId: string;
  payerEmail: string;
  motivo: string;
  precoCentavos: number;
  ciclo: "MENSAL" | "ANUAL";
}>;

export type ResultadoPagamentoPix = Readonly<{
  id: string;
  status: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string | null;
  expiraEm: string | null;
}>;

export type PagamentoMercadoPagoDetalhado = Readonly<{
  id: number | string;
  status: string;
  status_detail?: string | null;
  external_reference?: string | null;
  payment_method_id?: string | null;
  transaction_amount?: number | null;
  currency_id?: string | null;
  date_created?: string | null;
  date_approved?: string | null;
  date_of_expiration?: string | null;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  } | null;
  payer?: {
    id?: number | string | null;
    email?: string | null;
  } | null;
  metadata?: {
    tipo?: string | null;
    ciclo?: string | null;
    perfil_id?: string | null;
  } | null;
}>;

export type AssinaturaMercadoPagoDetalhada = Readonly<{
  id: string;
  status: string;
  payer_id?: number | string | null;
  payer_email?: string | null;
  external_reference?: string | null;
  preapproval_plan_id?: string | null;
  auto_recurring?: {
    transaction_amount?: string | number | null;
    currency_id?: string | null;
    frequency?: number | null;
    frequency_type?: string | null;
  } | null;
  next_payment_date?: string | null;
  init_point?: string | null;
  date_created?: string | null;
  last_modified?: string | null;
}>;

type FaturaMercadoPago = Readonly<{
  id?: string | number;
  preapproval_id: string;
  last_modified?: string | null;
  transaction_amount?: string | number | null;
  currency_id?: string | null;
  payment?: { id?: string | number | null; status?: string | null } | null;
}>;

export function mapearEstadoMercadoPago(
  status: string,
): EstadoAssinaturaSincronizado | null {
  const normalizado = status.toLowerCase().trim();
  if (normalizado === "authorized") {
    return "ATIVA";
  }
  if (normalizado === "paused") {
    return "PAGAMENTO_ATRASADO";
  }
  if (normalizado === "canceled" || normalizado === "cancelled") {
    return "INATIVA";
  }
  return null;
}

export function obterFimPeriodoAtualMercadoPago(
  assinatura: AssinaturaMercadoPagoDetalhada,
): Date | null {
  if (!assinatura.next_payment_date) return null;
  const data = new Date(assinatura.next_payment_date);
  return Number.isNaN(data.getTime()) ? null : data;
}

async function executarChamadaMercadoPago<T>(
  caminho: string,
  opcoes: RequestInit = {},
): Promise<T> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A integração com o Mercado Pago ainda não está configurada.",
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);

  try {
    const resposta = await fetch(`https://api.mercadopago.com${caminho}`, {
      ...opcoes,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...opcoes.headers,
      },
    });

    if (!resposta.ok) {
      const corpoErro = await resposta.text().catch(() => "");
      throw new Error(`Mercado Pago HTTP ${resposta.status}: ${corpoErro}`);
    }

    return (await resposta.json()) as T;
  } catch (erro) {
    if (erro instanceof ErroAplicacao) throw erro;

    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O serviço do Mercado Pago está temporariamente indisponível.",
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function criarCheckoutAssinaturaMercadoPago(
  input: CriarCheckoutMercadoPagoInput,
): Promise<{ url: string; preapprovalId: string }> {
  const resultado = await executarChamadaMercadoPago<{
    id: string;
    init_point: string;
    status?: string;
    auto_recurring?: AssinaturaMercadoPagoDetalhada["auto_recurring"];
  }>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: input.motivo,
      payer_email: input.payerEmail,
      back_url: input.urlSucesso,
      external_reference: input.perfilProfissionalId,
      auto_recurring: {
        frequency: input.frequenciaMeses,
        frequency_type: "months",
        transaction_amount: input.precoCentavos / 100,
        currency_id: "BRL",
      },
      status: "pending",
    }),
  });

  if (!resultado.id || !resultado.init_point || resultado.status !== "pending" ||
      Number(resultado.auto_recurring?.transaction_amount) !== input.precoCentavos / 100 ||
      resultado.auto_recurring?.currency_id !== "BRL" ||
      resultado.auto_recurring?.frequency !== input.frequenciaMeses ||
      resultado.auto_recurring?.frequency_type !== "months") {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O Mercado Pago não confirmou o link e o valor da assinatura.",
    );
  }

  return {
    url: resultado.init_point,
    preapprovalId: resultado.id,
  };
}

export async function criarPagamentoPixAssinatura(
  input: CriarPagamentoPixInput,
): Promise<ResultadoPagamentoPix> {
  const idempotencyKey = randomUUID();
  const resultado = await executarChamadaMercadoPago<{
    id: number | string;
    status: string;
    status_detail?: string;
    date_of_expiration?: string;
    point_of_interaction?: {
      transaction_data?: {
        qr_code?: string;
        qr_code_base64?: string;
        ticket_url?: string;
      };
    };
  }>("/v1/payments", {
    method: "POST",
    headers: {
      "X-Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      transaction_amount: input.precoCentavos / 100,
      description: input.motivo,
      payment_method_id: "pix",
      payer: {
        email: input.payerEmail,
      },
      external_reference: input.perfilProfissionalId,
      metadata: {
        tipo: "ASSINATURA_PIX",
        ciclo: input.ciclo,
        perfil_id: input.perfilProfissionalId,
      },
    }),
  });

  const qrCode = resultado.point_of_interaction?.transaction_data?.qr_code;
  const qrCodeBase64 = resultado.point_of_interaction?.transaction_data?.qr_code_base64;

  if (!resultado.id || !qrCode || !qrCodeBase64) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O Mercado Pago não confirmou os dados do Pix para pagamento.",
    );
  }

  return {
    id: String(resultado.id),
    status: resultado.status,
    qrCode,
    qrCodeBase64,
    ticketUrl: resultado.point_of_interaction?.transaction_data?.ticket_url ?? null,
    expiraEm: resultado.date_of_expiration ?? null,
  };
}

export async function obterPagamentoMercadoPago(
  id: string,
): Promise<PagamentoMercadoPagoDetalhado> {
  return executarChamadaMercadoPago<PagamentoMercadoPagoDetalhado>(
    `/v1/payments/${encodeURIComponent(id)}`,
  );
}

export async function buscarUltimoPagamentoAprovadoMercadoPago(
  perfilId: string,
): Promise<PagamentoMercadoPagoDetalhado | null> {
  try {
    const busca = await executarChamadaMercadoPago<{ results?: PagamentoMercadoPagoDetalhado[] }>(
      `/v1/payments/search?external_reference=${encodeURIComponent(perfilId)}&status=approved&sort=date_approved&criteria=desc&limit=1`,
    );
    return busca.results?.[0] ?? null;
  } catch {
    return null;
  }
}

export async function obterAssinaturaMercadoPago(
  preapprovalId: string,
): Promise<AssinaturaMercadoPagoDetalhada> {
  return executarChamadaMercadoPago<AssinaturaMercadoPagoDetalhada>(
    `/preapproval/${encodeURIComponent(preapprovalId)}`,
  );
}

export async function obterFaturaMercadoPago(id: string): Promise<FaturaMercadoPago> {
  return executarChamadaMercadoPago<FaturaMercadoPago>(
    `/authorized_payments/${encodeURIComponent(id)}`,
  );
}

export async function obterFaturaPorPagamentoMercadoPago(id: string): Promise<FaturaMercadoPago | null> {
  const busca = await executarChamadaMercadoPago<{ results?: FaturaMercadoPago[] }>(
    `/authorized_payments/search?payment_id=${encodeURIComponent(id)}`,
  );
  return busca.results?.find((fatura) => String(fatura.payment?.id) === id) ?? null;
}

export async function cancelarAssinaturaMercadoPago(
  preapprovalId: string,
): Promise<boolean> {
  try {
    const resposta = await executarChamadaMercadoPago<{ status?: string }>(`/preapproval/${encodeURIComponent(preapprovalId)}`, {
      method: "PUT",
      body: JSON.stringify({ status: "canceled" }),
    });
    return resposta.status === "canceled";
  } catch {
    return false;
  }
}

export function validarAssinaturaWebhookMercadoPago(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string;
  secret: string;
  toleranciaSegundos?: number;
  agora?: Date;
}): boolean {
  const {
    xSignature,
    xRequestId,
    dataId,
    secret,
    toleranciaSegundos = 300,
    agora = new Date(),
  } = params;
  if (!secret || !xSignature || !xRequestId || !dataId) return false;

  // x-signature tem formato: ts=...,v1=...
  const partes = xSignature.split(",").reduce<Record<string, string>>((acc, item) => {
    const [chave, valor] = item.split("=");
    if (chave && valor) acc[chave.trim()] = valor.trim();
    return acc;
  }, {});

  const ts = partes["ts"];
  const v1 = partes["v1"];
  if (!ts || !v1) return false;

  const tsNumero = Number(ts);
  if (!Number.isFinite(tsNumero) || tsNumero <= 0) return false;

  // Se o timestamp estiver em segundos (padrão Unix), converte para milissegundos
  const tsMs = ts.length <= 10 ? tsNumero * 1000 : tsNumero;
  if (Number.isFinite(toleranciaSegundos) && toleranciaSegundos > 0) {
    if (Math.abs(agora.getTime() - tsMs) > toleranciaSegundos * 1000) {
      return false;
    }
  }

  // Template do Mercado Pago: id:[data.id];request-id:[x-request-id];ts:[ts];
  const manifest = `id:${dataId.toLowerCase()};request-id:${xRequestId};ts:${ts};`;

  const hmacCalculado = createHmac("sha256", secret).update(manifest).digest("hex");

  if (hmacCalculado.length !== v1.length) return false;

  return timingSafeEqual(Buffer.from(hmacCalculado, "utf8"), Buffer.from(v1, "utf8"));
}

export async function normalizarEventoAssinaturaMercadoPago(
  objetoId: string,
  eventoId: string,
  tipo: "subscription_preapproval" | "subscription_authorized_payment" | "payment" = "subscription_preapproval",
): Promise<AtualizacaoAssinaturaMercadoPago | null> {
  const fatura = tipo === "subscription_authorized_payment"
    ? await obterFaturaMercadoPago(objetoId)
    : tipo === "payment"
      ? await obterFaturaPorPagamentoMercadoPago(objetoId)
    : null;

  if (tipo === "payment" && !fatura) {
    const pagamento = await obterPagamentoMercadoPago(objetoId).catch(() => null);
    if (!pagamento || !pagamento.id) return null;

    if (pagamento.payment_method_id === "pix" && pagamento.metadata?.tipo === "ASSINATURA_PIX") {
      if (pagamento.status !== "approved") {
        return null;
      }

      const ciclo = pagamento.metadata?.ciclo === "ANUAL" ? "ANUAL" : "MENSAL";
      const dias = ciclo === "ANUAL" ? 365 : 30;
      const valorCentavos = Math.round(Number(pagamento.transaction_amount) * 100);
      const dataCriacao = pagamento.date_approved
        ? new Date(pagamento.date_approved)
        : pagamento.date_created
          ? new Date(pagamento.date_created)
          : new Date();

      return {
        eventoId,
        eventoCriadoEm: Number.isNaN(dataCriacao.getTime()) ? new Date() : dataCriacao,
        perfilProfissionalId: pagamento.external_reference?.trim() || pagamento.metadata?.perfil_id || null,
        mercadoPagoPayerId: pagamento.payer?.id ? String(pagamento.payer.id) : null,
        mercadoPagoPreapprovalId: null,
        estado: "ATIVA",
        fimPeriodoAtual: null,
        pagamentoPixId: String(pagamento.id),
        diasAdicionaisPix: dias,
        valorFaturaCentavos: valorCentavos,
        moedaFatura: pagamento.currency_id ?? "BRL",
        metodoPagamento: "pix",
      };
    }

    return null;
  }

  const preapprovalId = fatura?.preapproval_id ?? objetoId;
  if (!preapprovalId) return null;
  const assinatura = await obterAssinaturaMercadoPago(preapprovalId);
  if (!assinatura || !assinatura.id) return null;

  const perfilProfissionalId = assinatura.external_reference?.trim() || null;
  const payerId = assinatura.payer_id ? String(assinatura.payer_id) : null;
  const estado = mapearEstadoMercadoPago(assinatura.status) === "INATIVA"
    ? "INATIVA"
    : fatura?.payment?.status === "approved" && assinatura.status === "authorized"
      ? "ATIVA"
      : assinatura.status === "paused"
        ? "PAGAMENTO_ATRASADO"
        : null;
  const fimPeriodoAtual = estado === "ATIVA"
    ? obterFimPeriodoAtualMercadoPago(assinatura)
    : null;
  if (estado === "ATIVA" && !fimPeriodoAtual) {
    throw new ErroAplicacao("INTEGRACAO_INDISPONIVEL", "A data do período pago não foi informada pelo Mercado Pago.");
  }
  const dataCriacao = fatura?.last_modified
    ? new Date(fatura.last_modified)
    : assinatura.last_modified
    ? new Date(assinatura.last_modified)
    : assinatura.date_created
      ? new Date(assinatura.date_created)
      : new Date();

  return {
    eventoId,
    eventoCriadoEm: Number.isNaN(dataCriacao.getTime()) ? new Date() : dataCriacao,
    perfilProfissionalId,
    mercadoPagoPayerId: payerId,
    mercadoPagoPreapprovalId: assinatura.id,
    estado,
    fimPeriodoAtual,
    planoId: assinatura.preapproval_plan_id ?? null,
    valorFaturaCentavos: fatura?.transaction_amount == null
      ? null
      : Math.round(Number(fatura.transaction_amount) * 100),
    moedaFatura: fatura?.currency_id ?? null,
    valorRecorrenciaCentavos: assinatura.auto_recurring?.transaction_amount == null
      ? null
      : Math.round(Number(assinatura.auto_recurring.transaction_amount) * 100),
    moedaRecorrencia: assinatura.auto_recurring?.currency_id ?? null,
    frequenciaRecorrencia: assinatura.auto_recurring?.frequency ?? null,
    tipoFrequenciaRecorrencia: assinatura.auto_recurring?.frequency_type ?? null,
  };
}
