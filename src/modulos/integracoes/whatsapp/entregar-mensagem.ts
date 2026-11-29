import { obterPrisma } from "@/compartilhado/prisma";
import { normalizarTelefoneParaE164 } from "@/compartilhado/telefone";
import type { ClienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { clienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { botWhatsAppEstaHabilitado } from "@/modulos/integracoes/whatsapp/configuracao";
import { invalidarEsperaCron } from "@/modulos/notificacoes/espera-cron";

const MAXIMO_TENTATIVAS = 3;
const DURACAO_BLOQUEIO_MS = 60_000;
const INTERVALO_REPETICAO_MS = 60_000;

export type ResultadoEntregaMensagemWhatsApp =
  | "ENVIADA"
  | "ADIADA"
  | "ESGOTADA";

export async function entregarMensagemWhatsApp(
  entregaId: string,
  adapter: Pick<ClienteEvolution, "enviarTexto"> = clienteEvolution,
  agora = new Date(),
): Promise<ResultadoEntregaMensagemWhatsApp> {
  if (!botWhatsAppEstaHabilitado()) return "ADIADA";
  const prisma = await obterPrisma();
  const reivindicada = await prisma.entregaMensagemWhatsApp.updateMany({
    where: {
      id: entregaId,
      tentativas: { lt: MAXIMO_TENTATIVAS },
      proximaTentativaEm: { lte: new Date(agora.getTime() + 10_000) },
      OR: [
        {
          estado: { in: ["PENDENTE", "FALHOU"] },
          OR: [{ bloqueadoAte: null }, { bloqueadoAte: { lte: agora } }],
        },
        { estado: "PROCESSANDO", bloqueadoAte: { lte: agora } },
      ],
    },
    data: {
      estado: "PROCESSANDO",
      tentativas: { increment: 1 },
      bloqueadoAte: new Date(agora.getTime() + DURACAO_BLOQUEIO_MS),
      erroCodigo: null,
    },
  });

  if (reivindicada.count !== 1) {
    const atual = await prisma.entregaMensagemWhatsApp.findUnique({
      where: { id: entregaId },
      select: { estado: true, tentativas: true },
    });
    if (atual?.estado === "ENVIADA") return "ENVIADA";
    return atual && atual.tentativas >= MAXIMO_TENTATIVAS
      ? "ESGOTADA"
      : "ADIADA";
  }

  const entrega = await prisma.entregaMensagemWhatsApp.findUnique({
    where: { id: entregaId },
    include: { integracaoWhatsApp: true },
  });
  if (!entrega) return "ESGOTADA";

  try {
    if (
      entrega.integracaoWhatsApp.estado !== "CONECTADA" ||
      !entrega.integracaoWhatsApp.botAtivo
    ) {
      throw new Error("WHATSAPP_INDISPONIVEL");
    }
    const enviada = await adapter.enviarTexto(
      entrega.integracaoWhatsApp.nomeInstancia,
      normalizarTelefoneParaE164(entrega.numeroTelefone),
      entrega.texto,
    );
    await prisma.entregaMensagemWhatsApp.update({
      where: { id: entrega.id },
      data: {
        estado: "ENVIADA",
        bloqueadoAte: null,
        identificadorExterno: enviada.identificadorExterno,
        erroCodigo: null,
        enviadaEm: new Date(),
      },
    });
    return "ENVIADA";
  } catch {
    await prisma.entregaMensagemWhatsApp.update({
      where: { id: entrega.id },
      data: {
        estado: "FALHOU",
        bloqueadoAte: null,
        proximaTentativaEm: new Date(agora.getTime() + INTERVALO_REPETICAO_MS),
        erroCodigo: "WHATSAPP_ENVIO_FALHOU",
      },
    });
    return entrega.tentativas >= MAXIMO_TENTATIVAS ? "ESGOTADA" : "ADIADA";
  } finally {
    await invalidarEsperaCron();
  }
}

export async function processarMensagensWhatsAppPendentes(
  agora = new Date(),
  limite = 50,
): Promise<number> {
  if (!botWhatsAppEstaHabilitado()) return 0;
  const prisma = await obterPrisma();
  const pendentes = await prisma.entregaMensagemWhatsApp.findMany({
    where: {
      tentativas: { lt: MAXIMO_TENTATIVAS },
      proximaTentativaEm: { lte: agora },
      OR: [
        { estado: { in: ["PENDENTE", "FALHOU"] } },
        { estado: "PROCESSANDO", bloqueadoAte: { lte: agora } },
      ],
    },
    orderBy: { proximaTentativaEm: "asc" },
    take: Math.min(Math.max(limite, 1), 50),
    select: { id: true },
  });

  let enviadas = 0;
  for (const pendente of pendentes) {
    if ((await entregarMensagemWhatsApp(pendente.id, clienteEvolution, agora)) === "ENVIADA") {
      enviadas += 1;
    }
  }
  return enviadas;
}
