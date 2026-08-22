import { createHmac, randomUUID } from "node:crypto";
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

export function calcularInicioJanela(
  agora: Date,
  janelaMinutos: number,
): Date {
  const duracaoMs = janelaMinutos * 60_000;
  return new Date(Math.floor(agora.getTime() / duracaoMs) * duracaoMs);
}

export function gerarHashOrigem(origem: string, segredo: string): string {
  if (segredo.length < 32) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A proteção das entradas públicas não está configurada.",
    );
  }

  return createHmac("sha256", segredo)
    .update(`agendaJa:origem:${origem}`)
    .digest("hex");
}

export async function obterHashOrigemAtual(): Promise<string> {
  const segredo = process.env.ORIGEM_HMAC_SECRET;
  if (!segredo) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A proteção das entradas públicas não está configurada.",
    );
  }

  return gerarHashOrigem(obterOrigemConfiavel(await headers()), segredo);
}

export async function registrarTentativaPublica(
  acao: AcaoPublica,
  limite: number,
  janelaMinutos: number,
) {
  if (!Number.isInteger(limite) || limite < 1) {
    throw new Error("O limite público deve ser um inteiro positivo.");
  }
  if (!Number.isInteger(janelaMinutos) || janelaMinutos < 1) {
    throw new Error("A janela pública deve ser um inteiro positivo.");
  }

  const origemHash = await obterHashOrigemAtual();
  return incrementarContadorPublico({
    acao,
    origemHash,
    limite,
    janelaMinutos,
  });
}

export type IncrementarContadorPublicoInput = Readonly<{
  acao: AcaoPublica;
  origemHash: string;
  limite: number;
  janelaMinutos: number;
  agora?: Date;
}>;

export async function incrementarContadorPublico({
  acao,
  origemHash,
  limite,
  janelaMinutos,
  agora = new Date(),
}: IncrementarContadorPublicoInput): Promise<void> {
  if (!Number.isInteger(limite) || limite < 1) {
    throw new Error("O limite público deve ser um inteiro positivo.");
  }
  if (!Number.isInteger(janelaMinutos) || janelaMinutos < 1) {
    throw new Error("A janela pública deve ser um inteiro positivo.");
  }
  const janelaInicio = calcularInicioJanela(agora, janelaMinutos);
  const expiraEm = new Date(
    janelaInicio.getTime() + janelaMinutos * 60_000 + 24 * 60 * 60_000,
  );
  const prisma = obterPrisma();

  const [contador] = await prisma.$queryRaw<Array<{ quantidade: number }>>`
    INSERT INTO "ContadorLimitePublico" (
      "id", "acao", "origemHash", "janelaInicio", "quantidade", "expiraEm", "atualizadoEm"
    )
    VALUES (
      ${randomUUID()}, ${acao}::"AcaoPublica", ${origemHash}, ${janelaInicio}, 1, ${expiraEm}, ${agora}
    )
    ON CONFLICT ("acao", "origemHash", "janelaInicio")
    DO UPDATE SET
      "quantidade" = "ContadorLimitePublico"."quantidade" + 1,
      "expiraEm" = EXCLUDED."expiraEm",
      "atualizadoEm" = EXCLUDED."atualizadoEm"
    RETURNING "quantidade"
  `;

  if (!contador || contador.quantidade > limite) {
    throw new ErroAplicacao(
      "LIMITE_EXCEDIDO",
      "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    );
  }
}
