import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import {
  construirEventoStripe,
  normalizarEventoAssinaturaStripe,
} from "@/compartilhado/stripe";
import { processarAtualizacaoAssinaturaStripe } from "@/modulos/assinaturas/processar-atualizacao-stripe";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    const corpo = await request.text();
    const evento = construirEventoStripe(
      corpo,
      request.headers.get("stripe-signature"),
    );
    const atualizacao = await normalizarEventoAssinaturaStripe(evento);
    const processado = atualizacao
      ? await processarAtualizacaoAssinaturaStripe(atualizacao)
      : false;

    return Response.json({ recebido: true, processado });
  } catch (erro) {
    if (erro instanceof ErroAplicacao) {
      const status = erro.codigo === "DADOS_INVALIDOS" ? 400 : 503;
      return Response.json({ recebido: false }, { status });
    }

    console.error("Falha ao processar webhook do Stripe", erro);
    return Response.json({ recebido: false }, { status: 500 });
  }
}
