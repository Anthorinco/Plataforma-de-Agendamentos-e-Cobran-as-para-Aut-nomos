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

function validarUrlRetorno(url: string) {
  const origemAplicacao = process.env.NEXT_PUBLIC_APP_URL;
  if (!origemAplicacao || new URL(url).origin !== new URL(origemAplicacao).origin) {
    throw new ErroAplicacao("DADOS_INVALIDOS", "A URL de retorno não é permitida.");
  }
}

function obterPriceIdStripe(): string {
  return process.env.STRIPE_PLANO_MENSAL_PRICE_ID?.trim() ?? "";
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
      const priceId = obterPriceIdStripe();
      if (!priceId) {
        throw new ErroAplicacao(
          "INTEGRACAO_INDISPONIVEL",
          "O preço do plano mensal não está configurado no Stripe.",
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
      return criarPortalStripe(customerId, urlRetorno);
    },
  );
}
