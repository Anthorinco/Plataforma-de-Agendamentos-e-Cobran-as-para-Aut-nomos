import { randomUUID } from "node:crypto";

import { z } from "zod";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import {
  lerJsonIntegracao,
  requisitarIntegracao,
} from "@/compartilhado/requisicao-externa";

export type EnviarEmailInput = Readonly<{
  para: string;
  assunto: string;
  texto: string;
  agendarPara?: Date;
  chaveIdempotencia: string;
}>;

const esquemaConfiguracaoResend = z.object({
  RESEND_API_KEY: z.string().trim().min(16),
  RESEND_FROM_EMAIL: z.string().trim().max(320).refine((valor) => {
    if (z.email().safeParse(valor).success) return true;
    const correspondencia = /<([^<>]+)>$/.exec(valor);
    return Boolean(correspondencia && z.email().safeParse(correspondencia[1]).success);
  }),
});

function extrairEnderecoEmail(valor: string): string | null {
  if (z.email().safeParse(valor).success) return valor.toLowerCase();
  const correspondencia = /<([^<>]+)>$/.exec(valor);
  if (correspondencia && z.email().safeParse(correspondencia[1]).success) {
    return correspondencia[1].toLowerCase();
  }
  return null;
}

export async function enviarEmail(input: EnviarEmailInput): Promise<string> {
  const simulacaoAtiva =
    process.env.NODE_ENV === "development" &&
    process.env.RESEND_SIMULATION_ENABLED === "true";
  if (simulacaoAtiva) {
    return `email-simulado-${randomUUID()}`;
  }

  const configuracao = esquemaConfiguracaoResend.safeParse(process.env);
  if (!configuracao.success) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O envio de e-mail não está configurado.",
    );
  }

  const emailRemetente = extrairEnderecoEmail(configuracao.data.RESEND_FROM_EMAIL);
  if (
    process.env.NODE_ENV === "production" &&
    emailRemetente?.endsWith("@resend.dev")
  ) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O domínio resend.dev não pode ser usado em produção. Configure um domínio verificado.",
    );
  }

  const resposta = await requisitarIntegracao("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${configuracao.data.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.chaveIdempotencia,
    },
    body: JSON.stringify({
      from: configuracao.data.RESEND_FROM_EMAIL,
      to: [input.para],
      subject: input.assunto,
      text: input.texto,
      scheduled_at: input.agendarPara?.toISOString(),
    }),
  });

  if (!resposta.ok) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O provedor de e-mail não aceitou a solicitação.",
    );
  }

  const dados = await lerJsonIntegracao<{ id?: string }>(resposta);
  if (!dados.id) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O provedor de e-mail não devolveu um identificador.",
    );
  }
  return dados.id;
}
