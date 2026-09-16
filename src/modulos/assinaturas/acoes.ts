"use server";

import { z } from "zod";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import {
  criarCheckoutStripe,
  criarClienteStripe,
  criarPortalStripe,
} from "@/compartilhado/stripe";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import type {
  AssinaturaDTO,
  IniciarCheckoutAssinaturaInput,
  RedirecionamentoStripeDTO,
} from "@/modulos/assinaturas/contratos";
import { novosPrecosConfigurados } from "@/modulos/assinaturas/configuracao-precos";
import {
  abrirPortalAssinaturaSchema,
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

function obterPriceIdStripe(ciclo: IniciarCheckoutAssinaturaInput["ciclo"]): string {
  if (novosPrecosConfigurados()) {
    return ciclo === "ANUAL"
      ? process.env.STRIPE_PLANO_ANUAL_PRICE_ID!.trim()
      : process.env.STRIPE_PLANO_MENSAL_NOVO_PRICE_ID!.trim();
  }
  return ciclo === "MENSAL"
    ? process.env.STRIPE_PLANO_MENSAL_PRICE_ID?.trim() ?? ""
    : "";
}

function paraAssinaturaDTO(assinatura: {
  estado: AssinaturaDTO["estado"];
  inicioTeste: Date;
  fimTeste: Date;
  fimPeriodoAtual: Date | null;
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
    if (assinatura.estado === "TESTE_ATIVO" && assinatura.fimTeste <= new Date()) {
      assinatura = await obterPrisma().assinatura.update({
        where: { id: assinatura.id },
        data: { estado: "INATIVA" },
      });
    }
    return paraAssinaturaDTO({
      ...assinatura,
      fusoHorario: perfil.fusoHorario,
    });
  });
}

export async function iniciarCheckoutAssinaturaAction(input: IniciarCheckoutAssinaturaInput): Promise<
  ResultadoAction<RedirecionamentoStripeDTO>
> {
  return executarComValidacao(
    iniciarCheckoutAssinaturaSchema,
    input,
    async ({ ciclo }) => {
      const origem = obterOrigemAplicacao();
      const urlSucesso = `${origem.origin}/painel/assinatura?resultado=sucesso`;
      const urlCancelamento = `${origem.origin}/painel/assinatura?resultado=cancelado`;

      const perfil = await exigirPerfilProfissional(false);
      if (
        perfil.assinatura &&
        ["ATIVA", "PAGAMENTO_ATRASADO", "CANCELAMENTO_AGENDADO"].includes(
          perfil.assinatura.estado,
        )
      ) {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "Sua assinatura já existe. Use Gerenciar assinatura para alterar a cobrança.",
        );
      }
      const priceId = obterPriceIdStripe(ciclo);
      if (!priceId) {
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "O serviço de pagamento está temporariamente indisponível. Tente novamente em alguns minutos.",
        );
      }
      let customerId = perfil.assinatura?.stripeCustomerId ?? null;
      if (!customerId) {
        const cliente = await criarClienteStripe({
          nome: perfil.nomePublico,
          perfilProfissionalId: perfil.id,
        });
        customerId = cliente.id;
        await obterPrisma().assinatura.update({
          where: { perfilProfissionalId: perfil.id },
          data: { stripeCustomerId: customerId },
        });
      }
      return criarCheckoutStripe({
        stripeCustomerId: customerId,
        perfilProfissionalId: perfil.id,
        stripePriceId: priceId,
        urlSucesso,
        urlCancelamento,
      });
    },
  );
}

export async function abrirPortalAssinaturaAction(): Promise<
  ResultadoAction<RedirecionamentoStripeDTO>
> {
  return executarComValidacao(
    abrirPortalAssinaturaSchema,
    undefined,
    async () => {
      const origem = obterOrigemAplicacao();
      const urlRetorno = `${origem.origin}/painel/assinatura`;

      const perfil = await exigirPerfilProfissional(false);
      const customerId = perfil.assinatura?.stripeCustomerId;
      if (!customerId) {
        throw new ErroAplicacao(
          "NAO_ENCONTRADO",
          "Ainda não encontramos uma assinatura ativa para gerenciar.",
        );
      }
      return criarPortalStripe(customerId, urlRetorno);
    },
  );
}
