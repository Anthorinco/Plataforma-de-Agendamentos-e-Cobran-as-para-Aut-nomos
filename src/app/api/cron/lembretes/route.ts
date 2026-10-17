import { createHash, timingSafeEqual } from "node:crypto";

import { processarLembretesDiarios } from "@/modulos/notificacoes/processar-lembretes";
import { registrarErroOperacional } from "@/compartilhado/log-operacional";
import { lerEsperaCron, registrarProximaVerificacaoCron } from "@/modulos/notificacoes/espera-cron";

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
    const agora = new Date();
    const espera = await lerEsperaCron(agora);
    if (espera && espera.verificarEm > agora.getTime()) {
      return Response.json(
        { executado: false, motivo: "SEM_TRABALHO_PREVISTO", proximaVerificacaoEm: new Date(espera.verificarEm).toISOString() },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const resultado = await processarLembretesDiarios({
      executadoEm: agora.toISOString(),
    });
    // Use a geração anterior ao processamento: invalidações concorrentes prevalecem.
    if (espera) await registrarProximaVerificacaoCron(espera.geracao, agora);
    return Response.json({ executado: true, resultado }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    registrarErroOperacional("cron_lembretes_falhou", erro);
    return Response.json({ executado: false }, { status: 503 });
  }
}
