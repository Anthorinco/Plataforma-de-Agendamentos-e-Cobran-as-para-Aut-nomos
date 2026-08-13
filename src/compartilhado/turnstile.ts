import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

export async function validarTokenTurnstile(token: string): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A proteção contra robôs não está configurada.",
    );
  }

  const resposta = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
    },
  );
  const resultado = (await resposta.json()) as { success?: boolean };
  if (!resposta.ok || !resultado.success) {
    throw new ErroAplicacao(
      "DADOS_INVALIDOS",
      "A verificação contra robôs falhou. Tente novamente.",
      [{ campo: "tokenTurnstile", mensagens: ["Token inválido."] }],
    );
  }
}
