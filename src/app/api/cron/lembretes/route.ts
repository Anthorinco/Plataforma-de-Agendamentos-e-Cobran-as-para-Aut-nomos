import { createHash, timingSafeEqual } from "node:crypto";

import { processarLembretesDiarios } from "@/modulos/notificacoes/processar-lembretes";
import { registrarErroOperacional } from "@/compartilhado/log-operacional";

export const runtime = "nodejs";

function autenticarCron(autorizacao: string | null, segredo: string): boolean {
  if (!autorizacao) return false;
  const hashRecebido = createHash("sha256").update(autorizacao).digest();
  const hashEsperado = createHash("sha256").update(`Bearer ${segredo}`).digest();
  return timingSafeEqual(hashRecebido, hashEsperado);
}

export async function GET(request: Request): Promise<Response> {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) {
    return Response.json({ executado: false }, { status: 503 });
  }

  if (!autenticarCron(request.headers.get("authorization"), segredo)) {
    return Response.json({ executado: false }, { status: 401 });
  }

  try {
    const resultado = await processarLembretesDiarios({
      executadoEm: new Date().toISOString(),
    });
    return Response.json({ executado: true, resultado });
  } catch (erro) {
    registrarErroOperacional("cron_lembretes_falhou", erro);
    return Response.json({ executado: false }, { status: 503 });
  }
}
