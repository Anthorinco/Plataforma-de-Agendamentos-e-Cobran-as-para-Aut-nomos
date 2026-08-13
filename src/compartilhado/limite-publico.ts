import { createHash } from "node:crypto";
import { headers } from "next/headers";

import type { AcaoPublica } from "@/gerado/prisma/enums";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";

export async function registrarTentativaPublica(
  acao: AcaoPublica,
  limite: number,
  janelaMinutos: number,
) {
  const cabecalhos = await headers();
  const origem =
    cabecalhos.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    cabecalhos.get("x-real-ip") ||
    "origem-desconhecida";
  const origemHash = createHash("sha256").update(origem).digest("hex");
  const prisma = obterPrisma();
  const inicioJanela = new Date(Date.now() - janelaMinutos * 60_000);
  const quantidade = await prisma.envioPublico.count({
    where: { acao, origemHash, criadoEm: { gte: inicioJanela } },
  });

  if (quantidade >= limite) {
    throw new ErroAplicacao(
      "LIMITE_EXCEDIDO",
      "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    );
  }

  await prisma.$transaction([
    prisma.envioPublico.deleteMany({
      where: {
        acao,
        origemHash,
        criadoEm: { lt: new Date(Date.now() - 24 * 60 * 60 * 1_000) },
      },
    }),
    prisma.envioPublico.create({ data: { acao, origemHash } }),
  ]);
}
