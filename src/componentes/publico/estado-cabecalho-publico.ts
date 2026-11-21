import { auth } from "@clerk/nextjs/server";

import { possuiPerfisPublicadosNoDiretorio } from "@/modulos/perfis/consultas";

export type EstadoCabecalhoPublico = Readonly<{
  autenticado: boolean;
  exibirDiretorio: boolean;
}>;

export async function obterEstadoCabecalhoPublico(): Promise<EstadoCabecalhoPublico> {
  const [autenticado, exibirDiretorio] = await Promise.all([
    auth()
      .then((sessao) => Boolean(sessao.userId))
      .catch(() => false),
    possuiPerfisPublicadosNoDiretorio().catch(() => false),
  ]);

  return { autenticado, exibirDiretorio };
}
