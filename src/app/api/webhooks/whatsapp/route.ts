import { createHash, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { obterPrisma } from "@/compartilhado/prisma";
import { variosBancos } from "@/compartilhado/config-bancos";
import { executarNoBanco } from "@/compartilhado/contexto-banco";
import { garantirIndicesIniciais } from "@/compartilhado/indices-bancos";
import { localizar } from "@/compartilhado/registro-bancos";
import { botWhatsAppEstaHabilitado } from "@/modulos/integracoes/whatsapp/configuracao";
import { normalizarWebhookEvolution } from "@/modulos/integracoes/whatsapp/esquemas";
import {
  ErroTemporarioWhatsApp,
  processarEventoWhatsApp,
} from "@/modulos/integracoes/whatsapp/processar-evento";

const LIMITE_CORPO_BYTES = 256 * 1_024;

export const runtime = "nodejs";

function resposta(estado: string, status: number) {
  return NextResponse.json({ estado }, { status });
}

function autenticarSegredo(cabecalho: string, hashEsperado: string): boolean {
  const resultado = /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(cabecalho);
  if (!resultado) return false;
  const recebido = Buffer.from(
    createHash("sha256").update(resultado[1]).digest("hex"),
    "utf8",
  );
  const esperado = Buffer.from(hashEsperado, "utf8");
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

export async function POST(requisicao: Request) {
  if (!botWhatsAppEstaHabilitado()) {
    return resposta("indisponivel", 503);
  }

  const tipoConteudo = requisicao.headers.get("content-type")?.split(";", 1)[0].trim();
  if (tipoConteudo !== "application/json") {
    return resposta("tipo_de_conteudo_invalido", 400);
  }

  const tamanhoDeclarado = Number(requisicao.headers.get("content-length") ?? 0);
  if (Number.isFinite(tamanhoDeclarado) && tamanhoDeclarado > LIMITE_CORPO_BYTES) {
    return resposta("corpo_muito_grande", 413);
  }

  const bytes = await requisicao.arrayBuffer();
  if (bytes.byteLength > LIMITE_CORPO_BYTES) {
    return resposta("corpo_muito_grande", 413);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return resposta("json_invalido", 400);
  }

  let evento;
  try {
    evento = normalizarWebhookEvolution(payload);
  } catch (erro) {
    if (erro instanceof ZodError) return resposta("evento_invalido", 422);
    return resposta("evento_invalido", 400);
  }

  const autorizacao = requisicao.headers.get("authorization");
  if (!autorizacao) return resposta("nao_autenticado", 401);
  if (!/^Bearer [A-Za-z0-9_-]{32,128}$/.test(autorizacao)) {
    return resposta("nao_autorizado", 403);
  }

  const nomeInstancia =
    evento.tipo === "PROCESSAR" ? evento.mensagem.instancia : evento.instancia;

  const executar = async () => {
  const integracao = await (await obterPrisma()).integracaoWhatsApp.findUnique({
    where: { nomeInstancia },
    select: {
      id: true,
      perfilProfissionalId: true,
      nomeInstancia: true,
      codigoAtivacaoPublico: true,
      segredoWebhookHash: true,
      estado: true,
      botAtivo: true,
    },
  });
  if (!integracao || !autenticarSegredo(autorizacao, integracao.segredoWebhookHash)) {
    return resposta("nao_autorizado", 403);
  }

  if (evento.tipo === "IGNORAR") return resposta("ignorado", 200);

  try {
    const resultado = await processarEventoWhatsApp(integracao, evento.mensagem);
    return resposta(resultado.estado.toLowerCase(), 200);
  } catch (erro) {
    if (erro instanceof ErroTemporarioWhatsApp) {
      return resposta("repetir_depois", 503);
    }
    return resposta("repetir_depois", 503);
  }
  };
  if (!variosBancos()) return executar();
  await garantirIndicesIniciais();
  const local = localizar("instancia", nomeInstancia);
  if (!local) return resposta("nao_autorizado", 403);
  return executarNoBanco(local.bancoId, executar, local.perfilId);
}
