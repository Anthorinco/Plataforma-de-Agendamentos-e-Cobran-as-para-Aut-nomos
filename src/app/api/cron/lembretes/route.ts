import { createHash, timingSafeEqual } from "node:crypto";

import { processarLembretesDiarios } from "@/modulos/notificacoes/processar-lembretes";
import { registrarErroOperacional } from "@/compartilhado/log-operacional";
import { lerEsperaCron, registrarProximaVerificacaoCron } from "@/modulos/notificacoes/espera-cron";
import { bancosConfigurados, variosBancos } from "@/compartilhado/config-bancos";
import { executarNoBanco } from "@/compartilhado/contexto-banco";
import { garantirIndicesIniciais, sincronizarBancoCompleto } from "@/compartilhado/indices-bancos";
import { bancoSincronizado, copiarRegistro, temPendencias } from "@/compartilhado/registro-bancos";
import { reconciliarConexoesWhatsApp } from "@/modulos/integracoes/whatsapp/reconciliar-conexao";

export const runtime = "nodejs";

function autenticarCron(autorizacao: string | null, segredo: string): boolean {
  if (!autorizacao) return false;
  const hashRecebido = createHash("sha256").update(autorizacao).digest();
  const hashEsperado = createHash("sha256").update(`Bearer ${segredo}`).digest();
  return timingSafeEqual(hashRecebido, hashEsperado);
}

async function processarBanco(agora: Date, forcar = false) {
  const espera = await lerEsperaCron(agora);
  if (!forcar && espera && espera.verificarEm > agora.getTime()) {
    return { executado: false, motivo: "SEM_TRABALHO_PREVISTO", proximaVerificacaoEm: new Date(espera.verificarEm).toISOString() };
  }
  try {
    await reconciliarConexoesWhatsApp();
  } catch (erro) {
    registrarErroOperacional("cron_whatsapp_conexao_falhou", erro);
  }
  const resultado = await processarLembretesDiarios({ executadoEm: agora.toISOString() });
  if (espera) await registrarProximaVerificacaoCron(espera.geracao, agora);
  return { executado: true, resultado };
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
    if (!variosBancos()) {
      return Response.json(await processarBanco(agora), { headers: { "Cache-Control": "no-store" } });
    }
    await garantirIndicesIniciais();
    const resultados: ({bancoId:string;erro?:boolean;executado:boolean}&Partial<Awaited<ReturnType<typeof processarBanco>>>)[] = [];
    for (const banco of bancosConfigurados()) {
      try {
        resultados.push(await executarNoBanco(banco.id, async () => {
          const conferir = temPendencias(banco.id) || agora.getTime() - bancoSincronizado(banco.id) >= 60 * 60_000;
          if (conferir) await sincronizarBancoCompleto(banco.id);
          return { bancoId: banco.id, ...await processarBanco(agora, conferir) };
        }));
      } catch (erro) {
        registrarErroOperacional("cron_banco_falhou", erro);
        resultados.push({ bancoId: banco.id, executado: false, erro: true });
      }
    }
    if (resultados.some(item => item.executado)) await copiarRegistro();
    return Response.json({ executado: resultados.some(item=>item.executado), bancos: resultados }, {
      status: resultados.some(item=>item.erro) ? 503 : 200, headers: { "Cache-Control": "no-store" },
    });
  } catch (erro) {
    registrarErroOperacional("cron_lembretes_falhou", erro);
    return Response.json({ executado: false }, { status: 503 });
  }
}
