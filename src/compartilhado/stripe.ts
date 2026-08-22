import Stripe from "stripe";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

export type EstadoAssinaturaSincronizado =
  | "ATIVA"
  | "PAGAMENTO_ATRASADO"
  | "CANCELAMENTO_AGENDADO"
  | "INATIVA";

export type AtualizacaoAssinaturaStripe = Readonly<{
  eventoId: string;
  eventoCriadoEm: Date;
  perfilProfissionalId: string | null;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  estado: EstadoAssinaturaSincronizado | null;
  fimPeriodoAtual: Date | null;
}>;

export type CriarClienteStripeInput = Readonly<{
  nome: string;
  perfilProfissionalId: string;
}>;

export type CriarCheckoutStripeInput = Readonly<{
  stripeCustomerId: string;
  perfilProfissionalId: string;
  stripePriceId: string;
  urlSucesso: string;
  urlCancelamento: string;
}>;

function obterStripe(): Stripe {
  const chave = process.env.STRIPE_SECRET_KEY;
  if (!chave) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A assinatura ainda não está configurada.",
    );
  }

  return new Stripe(chave, { maxNetworkRetries: 1, timeout: 8_000 });
}

async function executarChamadaStripe<T>(
  chamada: (stripe: Stripe) => Promise<T>,
): Promise<T> {
  try {
    return await chamada(obterStripe());
  } catch (erro) {
    if (erro instanceof ErroAplicacao) throw erro;

    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O Stripe está temporariamente indisponível.",
    );
  }
}

export function mapearEstadoAssinaturaStripe(
  estado: string,
  cancelamentoAgendado: boolean,
): EstadoAssinaturaSincronizado | null {
  if (estado === "active" || estado === "trialing") {
    return cancelamentoAgendado ? "CANCELAMENTO_AGENDADO" : "ATIVA";
  }

  if (estado === "past_due" || estado === "unpaid") {
    return "PAGAMENTO_ATRASADO";
  }

  if (
    estado === "canceled" ||
    estado === "incomplete_expired" ||
    estado === "paused"
  ) {
    return "INATIVA";
  }

  return null;
}

function obterFimPeriodoAtual(assinatura: Stripe.Subscription): Date | null {
  const fins = assinatura.items.data.map((item) => item.current_period_end);
  if (!fins.length) return null;

  return new Date(Math.max(...fins) * 1_000);
}

function normalizarAssinatura(
  evento: Stripe.Event,
  assinatura: Stripe.Subscription,
  perfilProfissionalId: string | null,
): AtualizacaoAssinaturaStripe {
  return {
    eventoId: evento.id,
    eventoCriadoEm: new Date(evento.created * 1_000),
    perfilProfissionalId,
    stripeCustomerId:
      typeof assinatura.customer === "string"
        ? assinatura.customer
        : assinatura.customer.id,
    stripeSubscriptionId: assinatura.id,
    estado: mapearEstadoAssinaturaStripe(
      assinatura.status,
      assinatura.cancel_at_period_end,
    ),
    fimPeriodoAtual: obterFimPeriodoAtual(assinatura),
  };
}

async function obterAssinaturaStripe(
  assinatura: string | Stripe.Subscription,
): Promise<Stripe.Subscription> {
  if (typeof assinatura !== "string") return assinatura;
  return executarChamadaStripe((stripe) =>
    stripe.subscriptions.retrieve(assinatura),
  );
}

export async function criarClienteStripe(
  input: CriarClienteStripeInput,
): Promise<{ id: string }> {
  const cliente = await executarChamadaStripe((stripe) =>
    stripe.customers.create(
      {
        name: input.nome,
        metadata: { perfilProfissionalId: input.perfilProfissionalId },
      },
      { idempotencyKey: `cliente:${input.perfilProfissionalId}` },
    ),
  );
  return { id: cliente.id };
}

export async function criarCheckoutStripe(
  input: CriarCheckoutStripeInput,
): Promise<{ url: string }> {
  const janelaIdempotencia = Math.floor(Date.now() / (10 * 60_000));
  const sessao = await executarChamadaStripe((stripe) =>
    stripe.checkout.sessions.create(
      {
        mode: "subscription",
        customer: input.stripeCustomerId,
        client_reference_id: input.perfilProfissionalId,
        line_items: [{ price: input.stripePriceId, quantity: 1 }],
        subscription_data: {
          metadata: { perfilProfissionalId: input.perfilProfissionalId },
        },
        success_url: input.urlSucesso,
        cancel_url: input.urlCancelamento,
      },
      {
        idempotencyKey: `checkout:${input.perfilProfissionalId}:${input.stripePriceId}:${janelaIdempotencia}`,
      },
    ),
  );

  if (!sessao.url) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O Stripe não devolveu a URL de checkout.",
    );
  }

  return { url: sessao.url };
}

export async function criarPortalStripe(
  stripeCustomerId: string,
  urlRetorno: string,
): Promise<{ url: string }> {
  const sessao = await executarChamadaStripe((stripe) =>
    stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: urlRetorno,
    }),
  );
  return { url: sessao.url };
}

export function construirEventoStripe(
  corpo: string,
  assinatura: string | null,
): Stripe.Event {
  const segredo = process.env.STRIPE_WEBHOOK_SECRET;
  if (!segredo) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O webhook do Stripe não está configurado.",
    );
  }
  if (!assinatura) {
    throw new ErroAplicacao(
      "DADOS_INVALIDOS",
      "A assinatura do webhook não foi informada.",
    );
  }

  try {
    return Stripe.webhooks.constructEvent(corpo, assinatura, segredo);
  } catch {
    throw new ErroAplicacao(
      "DADOS_INVALIDOS",
      "A assinatura do webhook é inválida.",
    );
  }
}

export async function normalizarEventoAssinaturaStripe(
  evento: Stripe.Event,
): Promise<AtualizacaoAssinaturaStripe | null> {
  if (evento.type === "checkout.session.completed") {
    const sessao = evento.data.object;
    if (!sessao.subscription) return null;
    const assinatura = await obterAssinaturaStripe(sessao.subscription);
    return normalizarAssinatura(
      evento,
      assinatura,
      sessao.client_reference_id,
    );
  }

  if (
    evento.type === "customer.subscription.created" ||
    evento.type === "customer.subscription.updated" ||
    evento.type === "customer.subscription.deleted"
  ) {
    return normalizarAssinatura(evento, evento.data.object, null);
  }

  if (evento.type === "invoice.paid" || evento.type === "invoice.payment_failed") {
    const referencia =
      evento.data.object.parent?.subscription_details?.subscription;
    if (!referencia) return null;
    const assinatura = await obterAssinaturaStripe(referencia);
    const atualizacao = normalizarAssinatura(evento, assinatura, null);

    return evento.type === "invoice.payment_failed"
      ? { ...atualizacao, estado: "PAGAMENTO_ATRASADO" }
      : atualizacao;
  }

  return null;
}
