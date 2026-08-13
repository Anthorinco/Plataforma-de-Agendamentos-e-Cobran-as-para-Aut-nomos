"use server";

import Stripe from "stripe";
import { z } from "zod";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import type {
  AbrirPortalAssinaturaInput,
  AssinaturaDTO,
  IniciarCheckoutAssinaturaInput,
  RedirecionamentoStripeDTO,
} from "@/modulos/assinaturas/contratos";
import {
  abrirPortalAssinaturaSchema,
  iniciarCheckoutAssinaturaSchema,
} from "@/modulos/assinaturas/esquemas";
import { assinaturaPermiteReservas } from "@/modulos/perfis/regras";

function obterStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A assinatura ainda não está configurada.",
    );
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

function validarUrlRetorno(url: string) {
  const origemAplicacao = process.env.NEXT_PUBLIC_APP_URL;
  if (!origemAplicacao || new URL(url).origin !== new URL(origemAplicacao).origin) {
    throw new ErroAplicacao("DADOS_INVALIDOS", "A URL de retorno não é permitida.");
  }
}

function paraAssinaturaDTO(assinatura: {
  estado: AssinaturaDTO["estado"];
  inicioTeste: Date;
  fimTeste: Date;
  fimPeriodoAtual: Date | null;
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
    return paraAssinaturaDTO(assinatura);
  });
}

export async function iniciarCheckoutAssinaturaAction(
  input: IniciarCheckoutAssinaturaInput,
): Promise<ResultadoAction<RedirecionamentoStripeDTO>> {
  return executarComValidacao(
    iniciarCheckoutAssinaturaSchema,
    input,
    async ({ urlSucesso, urlCancelamento }) => {
      validarUrlRetorno(urlSucesso);
      validarUrlRetorno(urlCancelamento);
      const perfil = await exigirPerfilProfissional(false);
      const priceId = process.env.STRIPE_PRICE_ID;
      if (!priceId) {
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "O preço da assinatura não está configurado.",
        );
      }
      const stripe = obterStripe();
      let customerId = perfil.assinatura?.stripeCustomerId ?? null;
      if (!customerId) {
        const cliente = await stripe.customers.create({
          name: perfil.nomePublico,
          metadata: { perfilProfissionalId: perfil.id },
        });
        customerId = cliente.id;
        await obterPrisma().assinatura.update({
          where: { perfilProfissionalId: perfil.id },
          data: { stripeCustomerId: customerId },
        });
      }
      const sessao = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer: customerId,
        client_reference_id: perfil.id,
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: urlSucesso,
        cancel_url: urlCancelamento,
      });
      if (!sessao.url) {
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "O Stripe não devolveu a URL de checkout.",
        );
      }
      return { url: sessao.url };
    },
  );
}

export async function abrirPortalAssinaturaAction(
  input: AbrirPortalAssinaturaInput,
): Promise<ResultadoAction<RedirecionamentoStripeDTO>> {
  return executarComValidacao(
    abrirPortalAssinaturaSchema,
    input,
    async ({ urlRetorno }) => {
      validarUrlRetorno(urlRetorno);
      const perfil = await exigirPerfilProfissional(false);
      const customerId = perfil.assinatura?.stripeCustomerId;
      if (!customerId) {
        throw new ErroAplicacao(
          "NAO_ENCONTRADO",
          "Ainda não existe uma assinatura para gerenciar.",
        );
      }
      const sessao = await obterStripe().billingPortal.sessions.create({
        customer: customerId,
        return_url: urlRetorno,
      });
      return { url: sessao.url };
    },
  );
}
