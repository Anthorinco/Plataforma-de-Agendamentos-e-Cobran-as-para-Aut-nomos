import { createHash, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { CorpoRequisicaoMuitoGrande, lerCorpoLimitado } from "@/compartilhado/corpo-requisicao";
import { obterPrisma } from "@/compartilhado/prisma";
import { variosBancos } from "@/compartilhado/config-bancos";
import { executarNoBanco } from "@/compartilhado/contexto-banco";
import { garantirIndicesIniciais } from "@/compartilhado/indices-bancos";
import { localizar } from "@/compartilhado/registro-bancos";
import { clienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { botWhatsAppEstaHabilitado } from "@/modulos/integracoes/whatsapp/configuracao";
import { normalizarWebhookEvolution } from "@/modulos/integracoes/whatsapp/esquemas";
import { processarEventoWhatsApp } from "@/modulos/integracoes/whatsapp/processar-evento";
import { estadoWhatsAppConfirmado, registrarEstadoWhatsApp } from "@/modulos/integracoes/whatsapp/reconciliar-conexao";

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

  const autorizacao = requisicao.headers.get("authorization");
  if (!autorizacao) return resposta("nao_autenticado", 401);
  if (!/^Bearer [A-Za-z0-9_-]{32,128}$/.test(autorizacao)) {
    return resposta("nao_autorizado", 403);
  }

  const tipoConteudo = requisicao.headers.get("content-type")?.split(";", 1)[0].trim();
  if (tipoConteudo !== "application/json") {
    return resposta("tipo_de_conteudo_invalido", 400);
  }

  let corpoTexto: string;
  try {
    corpoTexto = await lerCorpoLimitado(requisicao);
  } catch (erro) {
    if (erro instanceof CorpoRequisicaoMuitoGrande) return resposta("corpo_muito_grande", 413);
    throw erro;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(corpoTexto) as unknown;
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

  const nomeInstancia =
    evento.tipo === "PROCESSAR" ? evento.mensagem.instancia : evento.instancia;

  const executar = async () => {
    const prisma = await obterPrisma();
    const integracao = await prisma.integracaoWhatsApp.findUnique({
      where: { nomeInstancia },
      select: {
        id: true,
        perfilProfissionalId: true,
        nomeInstancia: true,
        codigoAtivacaoPublico: true,
        segredoWebhookHash: true,
        estado: true,
        botAtivo: true,
        atualizadoEm: true,
      },
    });
    if (!integracao || !autenticarSegredo(autorizacao, integracao.segredoWebhookHash)) {
      return resposta("nao_autorizado", 403);
    }

    if (evento.tipo === "IGNORAR") return resposta("ignorado", 200);

    try {
      if (evento.tipo === "CONEXAO") {
        if (!estadoWhatsAppConfirmado(evento.estado) ||
          (integracao.estado !== "CONECTADA" && integracao.estado !== "DESCONECTADA")) {
          return resposta("ignorado", 200);
        }
        // O evento sinaliza a mudança; a Evolution confirma o estado atual.
        const atual = await clienteEvolution.obterEstado(integracao.nomeInstancia);
        const estado = estadoWhatsAppConfirmado(atual.estado);
        if (!estado) return resposta("ignorado", 200);

        const atualizada = await registrarEstadoWhatsApp(prisma, integracao, estado, new Date());
        if (!atualizada) return resposta("repetir_depois", 503);
        return resposta(estado === integracao.estado ? "ignorado" : estado.toLowerCase(), 200);
      }

      const resultado = await processarEventoWhatsApp(integracao, evento.mensagem);
      return resposta(resultado.estado.toLowerCase(), 200);
    } catch {
      return resposta("repetir_depois", 503);
    }
  };
  if (!variosBancos()) return executar();
  await garantirIndicesIniciais();
  const local = localizar("instancia", nomeInstancia);
  if (!local) return resposta("nao_autorizado", 403);
  return executarNoBanco(local.bancoId, executar, local.perfilId);
}
