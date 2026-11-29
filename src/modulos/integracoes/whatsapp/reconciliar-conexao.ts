import { contextoBanco } from "@/compartilhado/contexto-banco";
import { obterPrisma } from "@/compartilhado/prisma";
import type { EstadoConexaoWhatsApp } from "@/gerado/prisma/client";
import { clienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { botWhatsAppEstaHabilitado } from "@/modulos/integracoes/whatsapp/configuracao";

type EstadoSincronizavel = "CONECTADA" | "DESCONECTADA";
type IntegracaoVerificada = {
  id: string;
  perfilProfissionalId: string;
  estado: EstadoConexaoWhatsApp;
  atualizadoEm: Date;
};
type Prisma = Awaited<ReturnType<typeof obterPrisma>>;

export function estadoWhatsAppConfirmado(estado: string | undefined): EstadoSincronizavel | null {
  if (estado === "open") return "CONECTADA";
  if (estado === "close") return "DESCONECTADA";
  return null;
}

export async function registrarEstadoWhatsApp(
  prisma: Prisma,
  integracao: IntegracaoVerificada,
  estado: EstadoSincronizavel,
  agora: Date,
): Promise<boolean> {
  // updateMany retorna só uma contagem; informe ao índice do shard qual perfil conferir.
  contextoBanco()?.perfis.add(integracao.perfilProfissionalId);
  // Uma observação confirmada também invalida leituras antigas se o estado não mudou.
  const versao = new Date(Math.max(agora.getTime(), integracao.atualizadoEm.getTime() + 1));
  const resultado = await prisma.integracaoWhatsApp.updateMany({
    where: { id: integracao.id, estado: integracao.estado, atualizadoEm: integracao.atualizadoEm },
    data: {
      estado,
      botAtivo: estado === integracao.estado ? undefined : false,
      ultimaVerificacaoEm: agora,
      atualizadoEm: versao,
      erroCodigo: null,
    },
  });
  return resultado.count > 0;
}

export async function reconciliarConexoesWhatsApp(): Promise<void> {
  if (!botWhatsAppEstaHabilitado()) return;

  const prisma = await obterPrisma();
  const integracoes = await prisma.integracaoWhatsApp.findMany({
    where: { estado: { in: ["CONECTADA", "DESCONECTADA"] } },
    select: { id: true, perfilProfissionalId: true, nomeInstancia: true, estado: true, atualizadoEm: true },
  });
  if (!integracoes.length) return;

  const estados = await clienteEvolution.listarEstadosInstancias();
  const agora = new Date();
  for (const integracao of integracoes) {
    const estado = estadoWhatsAppConfirmado(estados.get(integracao.nomeInstancia));
    if (estado) {
      await registrarEstadoWhatsApp(prisma, integracao, estado, agora);
    }
  }
}
