import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { validarAssinaturaWebhookMercadoPago } from "@/compartilhado/mercadopago";
import { normalizarEventoAssinaturaMercadoPago } from "@/compartilhado/mercadopago";
import { bancosConfigurados, variosBancos } from "@/compartilhado/config-bancos";
import { executarNoBanco } from "@/compartilhado/contexto-banco";
import { garantirIndicesIniciais } from "@/compartilhado/indices-bancos";
import { localizar } from "@/compartilhado/registro-bancos";
import {
  processarEventoMercadoPago,
  type EventoMercadoPagoPayload,
} from "@/modulos/assinaturas/processar-evento-mercadopago";

export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 256 * 1_024;

export async function POST(request: Request): Promise<Response> {
  try {
    const tamanhoHeader = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(tamanhoHeader) && tamanhoHeader > MAX_PAYLOAD_BYTES) {
      return Response.json({ recebido: false, erro: "Payload muito grande" }, { status: 413 });
    }

    const corpoTexto = await request.text();
    if (Buffer.byteLength(corpoTexto, "utf8") > MAX_PAYLOAD_BYTES) {
      return Response.json({ recebido: false, erro: "Payload muito grande" }, { status: 413 });
    }

    let corpoJson: EventoMercadoPagoPayload;
    try {
      corpoJson = JSON.parse(corpoTexto) as EventoMercadoPagoPayload;
    } catch {
      return Response.json({ recebido: false, erro: "JSON inválido" }, { status: 400 });
    }

    if (!corpoJson || typeof corpoJson !== "object" ||
        (typeof corpoJson.id !== "string" && typeof corpoJson.id !== "number") ||
        !corpoJson.type ||
        !corpoJson.data ||
        (typeof corpoJson.data.id !== "string" && typeof corpoJson.data.id !== "number")) {
      return Response.json({ recebido: false, erro: "Evento inválido" }, { status: 400 });
    }

    const idCorpo = String(corpoJson.data.id);
    const dataId = new URL(request.url).searchParams.get("data.id") ?? idCorpo;
    if (dataId.toLowerCase() !== idCorpo.toLowerCase()) {
      return Response.json({ recebido: false, erro: "Evento inválido" }, { status: 400 });
    }

    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim() ?? "";
    const xSignature = request.headers.get("x-signature");
    const xRequestId = request.headers.get("x-request-id");

    const assinaturaValida = validarAssinaturaWebhookMercadoPago({
      xSignature,
      xRequestId,
      dataId,
      secret,
    });

    if (!assinaturaValida) {
      return Response.json(
        { recebido: false, erro: "Assinatura do webhook inválida" },
        { status: 400 },
      );
    }

    const resultado = await (async () => {
      if (!variosBancos() || !["payment", "subscription_preapproval", "subscription_authorized_payment"].includes(corpoJson.type!)) {
        return processarEventoMercadoPago(corpoJson);
      }
      await garantirIndicesIniciais();
      const atualizacao = await normalizarEventoAssinaturaMercadoPago(idCorpo, String(corpoJson.id), corpoJson.type as "payment" | "subscription_preapproval" | "subscription_authorized_payment");
      const local = (atualizacao?.perfilProfissionalId ? localizar("perfil", atualizacao.perfilProfissionalId) : null) ??
        (atualizacao?.mercadoPagoPreapprovalId ? localizar("assinaturaMP", atualizacao.mercadoPagoPreapprovalId) : null);
      return executarNoBanco(local?.bancoId ?? bancosConfigurados()[0].id, () => processarEventoMercadoPago(corpoJson, atualizacao), local?.perfilId);
    })();

    if (resultado === "EM_PROCESSAMENTO") {
      return Response.json({ recebido: false }, { status: 503 });
    }

    return Response.json({
      recebido: true,
      processado: resultado === "PROCESSADO" || resultado === "REPETIDO",
    });
  } catch (erro) {
    if (erro instanceof ErroAplicacao) {
      const status = erro.codigo === "DADOS_INVALIDOS" ? 400 : 503;
      return Response.json({ recebido: false, erro: erro.message }, { status });
    }

    return Response.json({ recebido: false }, { status: 503 });
  }
}
