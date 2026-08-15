import { createHash } from "node:crypto";
import { headers } from "next/headers";

import type { AcaoPublica } from "@/gerado/prisma/enums";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";

export function obterOrigemConfiavel(
  cabecalhos: Pick<Headers, "get">,
): string {
  const origemDaPlataforma =
    cabecalhos.get("x-vercel-forwarded-for") ||
    cabecalhos.get("cf-connecting-ip") ||
    cabecalhos.get("x-real-ip");

  if (origemDaPlataforma?.trim()) {
    return origemDaPlataforma.split(",")[0].trim();
  }

  const cadeiaDeProxies = cabecalhos
    .get("x-forwarded-for")
    ?.split(",")
    .map((origem) => origem.trim())
    .filter(Boolean);

  return cadeiaDeProxies?.at(-1) || "origem-desconhecida";
}

export async function registrarTentativaPublica(
  acao: AcaoPublica,
  limite: number,
  janelaMinutos: number,
) {
  const cabecalhos = await headers();
  const origem = obterOrigemConfiavel(cabecalhos);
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
