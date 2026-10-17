"use server";

import { currentUser } from "@clerk/nextjs/server";
import { z } from "zod";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import {
  buscarUltimoPagamentoAprovadoMercadoPago,
  cancelarAssinaturaMercadoPago,
  criarCheckoutAssinaturaMercadoPago,
  criarPagamentoPixAssinatura,
  normalizarEventoAssinaturaMercadoPago,
  obterAssinaturaMercadoPago,
  obterPagamentoMercadoPago,
} from "@/compartilhado/mercadopago";
import { obterPrisma } from "@/compartilhado/prisma";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import { integracaoMercadoPagoConfigurada } from "@/modulos/assinaturas/configuracao-precos";
import { PLANO_ANUAL, PLANO_MENSAL } from "@/modulos/assinaturas/plano";
import { processarAtualizacaoAssinaturaMercadoPago } from "@/modulos/assinaturas/processar-atualizacao-mercadopago";
import type {
  AssinaturaDTO,
  ConsultarStatusPixInput,
  DadosPixAssinaturaDTO,
  IniciarCheckoutAssinaturaInput,
  RedirecionamentoCheckoutDTO,
  ResultadoCancelamentoDTO,
  StatusPagamentoPixDTO,
} from "@/modulos/assinaturas/contratos";
import {
  cancelarAssinaturaSchema,
  consultarStatusPixSchema,
  iniciarCheckoutAssinaturaSchema,
} from "@/modulos/assinaturas/esquemas";
import { assinaturaPermiteReservas } from "@/modulos/perfis/regras";

function obterOrigemAplicacao(): URL {
  let valor = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (
    !valor ||
    (process.env.NODE_ENV === "production" &&
      (valor.startsWith("http://localhost") || valor.startsWith("http://127.0.0.1")))
  ) {
    if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
      valor = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    } else if (process.env.VERCEL_URL) {
      valor = `https://${process.env.VERCEL_URL}`;
    }
  }

  if (!valor) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A origem da aplicação não está configurada.",
    );
  }

  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A origem da aplicação é inválida.",
    );
  }

  if (url.pathname !== "/" || url.search || url.hash) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A origem da aplicação não pode conter caminhos adicionais, busca ou fragmentos.",
    );
  }

  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A origem da aplicação deve usar HTTPS em produção.",
    );
  }

  return url;
}

async function obterEmailPagador(): Promise<string> {
  const usuario = await currentUser();
  const email = usuario?.emailAddresses?.find(
    (item: { id: string; emailAddress: string }) => item.id === usuario.primaryEmailAddressId,
  )?.emailAddress ?? usuario?.emailAddresses?.[0]?.emailAddress;
  if (!email) {
    throw new ErroAplicacao("DADOS_INVALIDOS", "Adicione um e-mail à sua conta antes de assinar.");
  }
  return email;
}

function paraAssinaturaDTO(assinatura: {
  estado: AssinaturaDTO["estado"];
  inicioTeste: Date;
  fimTeste: Date;
  fimPeriodoAtual: Date | null;
  mercadoPagoPreapprovalId?: string | null;
  fusoHorario: string;
}): AssinaturaDTO {
  const receberNovasReservas = assinaturaPermiteReservas(
    assinatura,
    new Date(),
  );
  return {
    estado: assinatura.estado,
    inicioTeste: assinatura.inicioTeste.toISOString(),
    fimTeste: assinatura.fimTeste.toISOString(),
    fimPeriodoAtual: assinatura.fimPeriodoAtual?.toISOString() ?? null,
    cobrancaMercadoPago: Boolean(assinatura.mercadoPagoPreapprovalId),
    fusoHorario: assinatura.fusoHorario,
    receberNovasReservas,
    somenteLeitura: !receberNovasReservas,
  };
}

export async function obterMinhaAssinaturaAction(): Promise<
  ResultadoAction<AssinaturaDTO>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(false);
    let assinatura = perfil.assinatura;
    if (!assinatura) {
      throw new ErroAplicacao("NAO_ENCONTRADO", "A assinatura não foi encontrada.");
    }

    // Auto-sincronização de contingência com Mercado Pago (se o webhook não chegou ou atrasou)
    const precisaSincronizar =
      assinatura.estado === "TESTE_ATIVO" ||
      assinatura.estado === "INATIVA" ||
      assinatura.estado === "PAGAMENTO_ATRASADO" ||
      (assinatura.estado === "ATIVA" && !assinatura.fimPeriodoAtual);

    if (precisaSincronizar && integracaoMercadoPagoConfigurada()) {
      try {
        const ultimoPagamento = await buscarUltimoPagamentoAprovadoMercadoPago(perfil.id);
        if (ultimoPagamento && ultimoPagamento.status === "approved") {
          const atualizacao = await normalizarEventoAssinaturaMercadoPago(
            String(ultimoPagamento.id),
            `payment_${ultimoPagamento.id}`,
            "payment",
          );
          if (atualizacao) {
            await processarAtualizacaoAssinaturaMercadoPago(atualizacao);
            const atualizada = await (await obterPrisma()).assinatura.findUnique({
              where: { id: assinatura.id },
            });
            if (atualizada) {
              assinatura = atualizada;
            }
          }
        } else if (assinatura.mercadoPagoPreapprovalId) {
          const subMp = await obterAssinaturaMercadoPago(assinatura.mercadoPagoPreapprovalId).catch(() => null);
          if (subMp && subMp.status === "authorized") {
            const atualizacao = await normalizarEventoAssinaturaMercadoPago(
              assinatura.mercadoPagoPreapprovalId,
              `preapproval_${assinatura.mercadoPagoPreapprovalId}`,
              "subscription_preapproval",
            );
            if (atualizacao) {
              await processarAtualizacaoAssinaturaMercadoPago(atualizacao);
              const atualizada = await (await obterPrisma()).assinatura.findUnique({
                where: { id: assinatura.id },
              });
              if (atualizada) {
                assinatura = atualizada;
              }
            }
          }
        }
      } catch {
        // Segue silenciosamente com a assinatura local em caso de instabilidade externa
      }
    }

    const agora = new Date();
    const testeVencido = assinatura.estado === "TESTE_ATIVO" && assinatura.fimTeste <= agora;
    const cancelamentoVencido = assinatura.estado === "CANCELAMENTO_AGENDADO" &&
      (!assinatura.fimPeriodoAtual || assinatura.fimPeriodoAtual <= agora);
    const periodoMercadoPagoVencido = assinatura.estado === "ATIVA" &&
      Boolean(assinatura.mercadoPagoPreapprovalId) &&
      (!assinatura.fimPeriodoAtual || assinatura.fimPeriodoAtual <= agora);
    const isVitalicio =
      assinatura.fimPeriodoAtual &&
      new Date(assinatura.fimPeriodoAtual).getFullYear() >= 2090;
    const periodoPixVencido =
      assinatura.estado === "ATIVA" &&
      !assinatura.mercadoPagoPreapprovalId &&
      !isVitalicio &&
      Boolean(assinatura.fimPeriodoAtual && assinatura.fimPeriodoAtual <= agora);
    if (testeVencido || cancelamentoVencido || periodoMercadoPagoVencido || periodoPixVencido) {
      const prisma = await obterPrisma();
      await prisma.assinatura.updateMany({
        where: {
          id: assinatura.id,
          estado: assinatura.estado,
          ...(testeVencido
            ? { fimTeste: { lte: agora } }
            : {
                OR: [
                  { fimPeriodoAtual: null },
                  { fimPeriodoAtual: { lte: agora } },
                ],
              }),
          ...(periodoMercadoPagoVencido
            ? { mercadoPagoPreapprovalId: { not: null } }
            : {}),
        },
        data: { estado: periodoMercadoPagoVencido ? "PAGAMENTO_ATRASADO" : "INATIVA" },
      });
      assinatura = await prisma.assinatura.findUnique({ where: { id: assinatura.id } });
      if (!assinatura) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A assinatura não foi encontrada.");
      }
    }
    return paraAssinaturaDTO({
      ...assinatura,
      fusoHorario: perfil.fusoHorario,
    });
  });
}

export async function iniciarCheckoutAssinaturaAction(
  input: IniciarCheckoutAssinaturaInput,
): Promise<ResultadoAction<RedirecionamentoCheckoutDTO>> {
  return executarComValidacao(
    iniciarCheckoutAssinaturaSchema,
    input,
    async ({ ciclo }) => {
      const origem = obterOrigemAplicacao();
      const urlSucesso = `${origem.origin}/painel/assinatura?resultado=sucesso`;

      const perfil = await exigirPerfilProfissional(false);
      if (!perfil.assinatura) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A assinatura do perfil não foi encontrada.");
      }
      if (
        (["ATIVA", "PAGAMENTO_ATRASADO"].includes(perfil.assinatura.estado) ||
          (perfil.assinatura.estado === "CANCELAMENTO_AGENDADO" &&
            Boolean(perfil.assinatura.fimPeriodoAtual && perfil.assinatura.fimPeriodoAtual > new Date())))
      ) {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "Sua assinatura já existe. Use o painel para gerenciar ou cancelar a cobrança.",
        );
      }

      if (!integracaoMercadoPagoConfigurada()) {
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "O serviço de pagamento está temporariamente indisponível. Tente novamente em alguns minutos.",
        );
      }

      const precoCentavos = ciclo === "ANUAL" ? PLANO_ANUAL.precoCentavos : PLANO_MENSAL.precoCentavos;
      const frequenciaMeses = ciclo === "ANUAL" ? 12 : 1;
      if (perfil.assinatura.mercadoPagoPreapprovalId) {
        try {
          const existente = await obterAssinaturaMercadoPago(perfil.assinatura.mercadoPagoPreapprovalId);
          if (existente.status !== "canceled" && existente.status !== "cancelled") {
            if (
              existente.status === "pending" &&
              existente.init_point &&
              Number(existente.auto_recurring?.transaction_amount) === precoCentavos / 100 &&
              existente.auto_recurring?.currency_id === "BRL" &&
              existente.auto_recurring?.frequency === frequenciaMeses &&
              existente.auto_recurring?.frequency_type === "months"
            ) {
              return { url: existente.init_point };
            }

            if (existente.status === "pending") {
              // Se o checkout anterior ainda estava pendente (não pago) e o usuário escolheu outro plano,
              // cancelamos a pendência anterior no Mercado Pago para gerar a nova sem travamento.
              await cancelarAssinaturaMercadoPago(perfil.assinatura.mercadoPagoPreapprovalId).catch(() => {});
            } else {
              throw new ErroAplicacao(
                "ESTADO_INVALIDO",
                "Já existe uma assinatura no Mercado Pago para esta conta. Conclua o checkout anterior ou entre em contato para trocar de plano.",
              );
            }
          }
        } catch (erro) {
          if (erro instanceof ErroAplicacao && erro.codigo === "ESTADO_INVALIDO") {
            throw erro;
          }
          // Se a assinatura anterior não for encontrada ou falhar na consulta, prossegue para criar um novo checkout
        }
      }

      const email = await obterEmailPagador();
      const checkout = await criarCheckoutAssinaturaMercadoPago({
        perfilProfissionalId: perfil.id,
        payerEmail: email,
        motivo: ciclo === "ANUAL" ? "AgendaJá - assinatura anual" : "AgendaJá - assinatura mensal",
        precoCentavos,
        frequenciaMeses,
        urlSucesso,
      });

      const vinculadas = await (await obterPrisma()).assinatura.updateMany({
        where: {
          perfilProfissionalId: perfil.id,
          mercadoPagoPreapprovalId: perfil.assinatura.mercadoPagoPreapprovalId,
        },
        data: { mercadoPagoPreapprovalId: checkout.preapprovalId },
      });
      if (vinculadas.count !== 1) {
        await cancelarAssinaturaMercadoPago(checkout.preapprovalId);
        throw new ErroAplicacao("ESTADO_INVALIDO", "Outra contratação já foi iniciada para esta conta. Atualize a página e tente novamente.");
      }

      return { url: checkout.url };
    },
  );
}

export async function cancelarAssinaturaAction(): Promise<
  ResultadoAction<ResultadoCancelamentoDTO>
> {
  return executarComValidacao(
    cancelarAssinaturaSchema,
    undefined,
    async () => {
      const perfil = await exigirPerfilProfissional(false);
      const preapprovalId = perfil.assinatura?.mercadoPagoPreapprovalId;
      if (!preapprovalId || !perfil.assinatura || !["ATIVA", "PAGAMENTO_ATRASADO"].includes(perfil.assinatura.estado)) {
        throw new ErroAplicacao(
          "NAO_ENCONTRADO",
          "Ainda não encontramos uma assinatura ativa para cancelar.",
        );
      }

      const sucesso = await cancelarAssinaturaMercadoPago(preapprovalId);
      if (!sucesso) {
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "Não foi possível cancelar a assinatura no Mercado Pago no momento. Tente novamente mais tarde.",
        );
      }

      const fimPeriodoAtual = perfil.assinatura?.fimPeriodoAtual;
      await (await obterPrisma()).assinatura.update({
        where: { perfilProfissionalId: perfil.id },
        data: {
          estado: fimPeriodoAtual && fimPeriodoAtual > new Date()
            ? "CANCELAMENTO_AGENDADO"
            : "INATIVA",
        },
      });

      return { cancelado: true };
    },
  );
}

export async function gerarPixAssinaturaAction(
  input: IniciarCheckoutAssinaturaInput,
): Promise<ResultadoAction<DadosPixAssinaturaDTO>> {
  return executarComValidacao(
    iniciarCheckoutAssinaturaSchema,
    input,
    async ({ ciclo }) => {
      const perfil = await exigirPerfilProfissional(false);
      if (!perfil.assinatura) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A assinatura do perfil não foi encontrada.");
      }

      if (
        perfil.assinatura.estado === "ATIVA" &&
        Boolean(perfil.assinatura.mercadoPagoPreapprovalId)
      ) {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "Você já possui uma assinatura ativa no cartão de crédito com renovação automática. Cancele a renovação no cartão antes de mudar para Pix.",
        );
      }

      if (!integracaoMercadoPagoConfigurada()) {
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "O serviço de pagamento está temporariamente indisponível. Tente novamente em alguns minutos.",
        );
      }

      const precoCentavos =
        ciclo === "ANUAL" ? PLANO_ANUAL.precoCentavos : PLANO_MENSAL.precoCentavos;
      const motivo =
        ciclo === "ANUAL"
          ? "AgendaJá - Assinatura Anual (365 dias de acesso)"
          : "AgendaJá - Assinatura Mensal (30 dias de acesso)";

      const email = await obterEmailPagador();

      const resultado = await criarPagamentoPixAssinatura({
        perfilProfissionalId: perfil.id,
        payerEmail: email,
        motivo,
        precoCentavos,
        ciclo,
      });

      return {
        pagamentoId: resultado.id,
        qrCode: resultado.qrCode,
        qrCodeBase64: resultado.qrCodeBase64,
        ticketUrl: resultado.ticketUrl,
        expiraEm: resultado.expiraEm,
        valorCentavos: precoCentavos,
        ciclo,
      };
    },
  );
}

export async function consultarStatusPagamentoPixAction(
  input: ConsultarStatusPixInput,
): Promise<ResultadoAction<StatusPagamentoPixDTO>> {
  return executarComValidacao(
    consultarStatusPixSchema,
    input,
    async ({ pagamentoId }) => {
      const perfil = await exigirPerfilProfissional(false);
      const pagamento = await obterPagamentoMercadoPago(pagamentoId);

      const ref = pagamento.external_reference?.trim() || pagamento.metadata?.perfil_id;
      if (ref !== perfil.id) {
        throw new ErroAplicacao(
          "NAO_AUTORIZADO",
          "Este pagamento não pertence ao seu perfil profissional.",
        );
      }

      if (pagamento.status === "approved") {
        const atualizacao = await normalizarEventoAssinaturaMercadoPago(
          pagamentoId,
          `payment_${pagamentoId}`,
          "payment",
        );
        if (atualizacao) {
          await processarAtualizacaoAssinaturaMercadoPago(atualizacao);
        }
        return {
          status: "approved",
          pago: true,
        };
      }

      return {
        status: pagamento.status,
        pago: false,
      };
    },
  );
}

