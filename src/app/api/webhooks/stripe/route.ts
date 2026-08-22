import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import {
  construirEventoStripe,
} from "@/compartilhado/stripe";
import { processarEventoStripe } from "@/modulos/assinaturas/processar-evento-stripe";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    const tamanho = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(tamanho) && tamanho > 256 * 1_024) {
      return Response.json({ recebido: false }, { status: 413 });
    }
    const corpo = await request.text();
    if (Buffer.byteLength(corpo, "utf8") > 256 * 1_024) {
      return Response.json({ recebido: false }, { status: 413 });
    }
    const evento = construirEventoStripe(
      corpo,
      request.headers.get("stripe-signature"),
    );
    const resultado = await processarEventoStripe(evento);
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
      return Response.json({ recebido: false }, { status });
    }

    return Response.json({ recebido: false }, { status: 503 });
  }
}
