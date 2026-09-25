import { headers } from "next/headers";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterOrigemConfiavel } from "@/compartilhado/limite-publico";
import {
  lerJsonIntegracao,
  requisitarIntegracao,
} from "@/compartilhado/requisicao-externa";

export async function validarTokenTurnstile(token: string, ipOrigem?: string): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A proteção contra robôs não está configurada.",
    );
  }

  let remoteip = ipOrigem;
  if (!remoteip) {
    try {
      const h = await headers();
      const ip = obterOrigemConfiavel(h);
      if (ip && ip !== "origem-desconhecida") {
        remoteip = ip;
      }
    } catch {
      // Fora de requisição HTTP (ex.: testes ou scripts)
    }
  }

  const corpoParams = new URLSearchParams({ secret, response: token });
  if (remoteip) {
    corpoParams.set("remoteip", remoteip);
  }

  const resposta = await requisitarIntegracao(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: corpoParams,
    },
  );
  if (!resposta.ok) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A proteção contra robôs está temporariamente indisponível.",
    );
  }

  const resultado = await lerJsonIntegracao<{ success?: boolean }>(resposta);
  if (!resultado.success) {
    throw new ErroAplicacao(
      "DADOS_INVALIDOS",
      "A verificação contra robôs falhou. Tente novamente.",
      [{ campo: "tokenTurnstile", mensagens: ["Token inválido."] }],
    );
  }
}
