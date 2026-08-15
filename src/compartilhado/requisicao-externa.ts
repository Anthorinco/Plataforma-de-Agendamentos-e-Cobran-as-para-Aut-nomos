import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

const TEMPO_LIMITE_MS = 8_000;

export async function requisitarIntegracao(
  url: string,
  init: RequestInit,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
  } catch {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O serviço externo está temporariamente indisponível.",
    );
  }
}

export async function lerJsonIntegracao<T>(resposta: Response): Promise<T> {
  try {
    return (await resposta.json()) as T;
  } catch {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O serviço externo devolveu uma resposta inválida.",
    );
  }
}
