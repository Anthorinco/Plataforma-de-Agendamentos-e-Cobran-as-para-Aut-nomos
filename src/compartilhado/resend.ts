import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

export type EnviarEmailInput = Readonly<{
  para: string;
  assunto: string;
  texto: string;
  agendarPara?: Date;
  chaveIdempotencia: string;
}>;

export async function enviarEmail(input: EnviarEmailInput): Promise<string> {
  const apiKey = process.env.RESEND_API_KEY;
  const remetente = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !remetente) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O envio de e-mails não está configurado.",
    );
  }

  const resposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.chaveIdempotencia,
    },
    body: JSON.stringify({
      from: remetente,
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

  const dados = (await resposta.json()) as { id?: string };
  if (!dados.id) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O provedor de e-mail não devolveu um identificador.",
    );
  }
  return dados.id;
}
