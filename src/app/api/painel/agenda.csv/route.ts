import { auth } from "@clerk/nextjs/server";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterHojeNoFuso } from "@/modulos/agenda/calendario";
import { exportarAtendimentosCsv } from "@/modulos/agenda/exportacao";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  const { userId } = await auth();
  if (!userId) return new Response("Entre para exportar seus atendimentos.", { status: 401 });
  let perfil: Awaited<ReturnType<typeof exigirPerfilProfissional>>;
  try {
    perfil = await exigirPerfilProfissional(false);
  } catch (erro) {
    if (erro instanceof ErroAplicacao && erro.codigo === "NAO_ENCONTRADO") {
      return new Response("Crie seu perfil profissional para exportar atendimentos.", { status: 404 });
    }
    throw erro;
  }
  const solicitado = new URL(request.url).searchParams.get("mes");
  const mes = solicitado ?? obterHojeNoFuso(perfil.fusoHorario, new Date()).slice(0, 7);
  if (!/^(20\d{2}|21\d{2})-(0[1-9]|1[0-2])$/.test(mes)) return new Response("Mês inválido.", { status: 400 });
  const csv = await exportarAtendimentosCsv(perfil, mes);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="agendaja-atendimentos-${mes}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
