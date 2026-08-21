import type { ErroActionDTO } from "@/compartilhado/contratos-action";

export type ErrosPorCampo = Readonly<Record<string, readonly string[]>>;

export function converterErrosPorCampo(
  erro: ErroActionDTO | null,
): ErrosPorCampo {
  if (!erro) return {};

  const mensagens = new Map<string, string[]>();
  for (const item of erro.campos) {
    mensagens.set(item.campo, [
      ...(mensagens.get(item.campo) ?? []),
      ...item.mensagens,
    ]);
  }

  return Object.fromEntries(mensagens);
}
