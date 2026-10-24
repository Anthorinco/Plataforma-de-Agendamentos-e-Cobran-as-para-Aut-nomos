import { createHmac, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";

import type { AcaoPublica } from "@/gerado/prisma/enums";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import { variosBancos } from "@/compartilhado/config-bancos";
import { incrementarLimite } from "@/compartilhado/registro-bancos";

function extrairPrimeiroIpValido(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const ip = valor.split(",")[0]?.trim();
  if (!ip) return null;
  return isIP(ip) !== 0 ? ip : null;
}

function extrairUltimoIpValido(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const partes = valor.split(",").map((p) => p.trim()).filter(Boolean);
  const ip = partes.at(-1);
  if (!ip) return null;
  return isIP(ip) !== 0 ? ip : null;
}

export function obterOrigemConfiavel(
  cabecalhos: Pick<Headers, "get">,
  cabecalhoConfiavel = process.env.ORIGEM_IP_CABECALHO?.trim() ||
    (process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : ""),
): string {
  const nome = cabecalhoConfiavel.trim().toLowerCase();
  if (!["x-vercel-forwarded-for", "cf-connecting-ip", "x-real-ip", "x-forwarded-for"].includes(nome)) {
    return "origem-desconhecida";
  }
  // O ingress deve sobrescrever este header e impedir acesso direto à origem.
  // Nunca troca para outro header fornecido pelo cliente se o selecionado faltar.
  const valor = cabecalhos.get(nome);
  const ip = nome === "x-forwarded-for"
    ? extrairUltimoIpValido(valor)
    : extrairPrimeiroIpValido(valor);
  return ip ?? "origem-desconhecida";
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
  if (variosBancos()) {
    const quantidade = incrementarLimite(acao, origemHash, janelaInicio.getTime(), expiraEm.getTime(), agora.getTime());
    if (quantidade > limite) throw new ErroAplicacao("LIMITE_EXCEDIDO", "Muitas tentativas. Aguarde alguns minutos e tente novamente.");
    return;
  }
  const prisma = await obterPrisma();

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
