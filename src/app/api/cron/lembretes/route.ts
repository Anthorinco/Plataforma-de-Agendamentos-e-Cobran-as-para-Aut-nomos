import { processarLembretesDiarios } from "@/modulos/notificacoes/processar-lembretes";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) {
    return Response.json({ executado: false }, { status: 503 });
  }

  if (request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return Response.json({ executado: false }, { status: 401 });
  }

  try {
    const resultado = await processarLembretesDiarios({
      executadoEm: new Date().toISOString(),
    });
    return Response.json({ executado: true, resultado });
  } catch (erro) {
    console.error("Falha ao processar lembretes diários", erro);
    return Response.json({ executado: false }, { status: 500 });
  }
}
