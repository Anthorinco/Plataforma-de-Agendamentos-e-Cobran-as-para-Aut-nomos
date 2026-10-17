import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { registrarErroOperacional } from "@/compartilhado/log-operacional";
import { obterPrisma } from "@/compartilhado/prisma";
import { botWhatsAppEstaHabilitado } from "@/modulos/integracoes/whatsapp/configuracao";
import { urlBancoAtual } from "@/compartilhado/contexto-banco";

const INTERVALO_CONFERENCIA_MS = 60 * 60_000;

type EsperaCron = Readonly<{
  geracao: string;
  verificarEm: number;
}>;

function arquivos() {
  const diretorio = process.env.CRON_CACHE_DIR;
  const banco = urlBancoAtual();
  if (!diretorio || !banco) return null;
  const chave = createHash("sha256").update(`${banco}|${process.env.WHATSAPP_BOT_ENABLED}`).digest("hex").slice(0, 24);
  const pasta = join(diretorio, chave);
  return { pasta, geracao: join(pasta, "geracao"), espera: join(pasta, "espera-v1.json") };
}

async function ler(caminho: string): Promise<string> {
  try {
    return await readFile(caminho, "utf8");
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw erro;
  }
}

async function gravar(pasta: string, caminho: string, conteudo: string) {
  await mkdir(pasta, { recursive: true, mode: 0o700 });
  const temporario = `${caminho}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporario, conteudo, { mode: 0o600 });
    await rename(temporario, caminho);
  } finally {
    await rm(temporario, { force: true });
  }
}

// Apenas para processos do mesmo host com CRON_CACHE_DIR compartilhado.
// Sem cache ou com falha de disco, o cron consulta o banco normalmente.
export async function lerEsperaCron(agora = new Date()): Promise<EsperaCron | null> {
  const caminhos = arquivos();
  if (!caminhos) return null;
  try {
    const geracao = await ler(caminhos.geracao);
    const conteudo = await ler(caminhos.espera);
    if (conteudo) {
      await access(caminhos.pasta, constants.W_OK);
      const salvo = JSON.parse(conteudo) as EsperaCron & { conferidoEm: number };
      if (
        salvo.geracao === geracao &&
        Number.isFinite(salvo.conferidoEm) &&
        Number.isFinite(salvo.verificarEm) &&
        salvo.conferidoEm <= agora.getTime() &&
        salvo.verificarEm <= salvo.conferidoEm + INTERVALO_CONFERENCIA_MS
      ) {
        return { geracao, verificarEm: salvo.verificarEm };
      }
    }
    return { geracao, verificarEm: 0 };
  } catch (erro) {
    registrarErroOperacional("cron_cache_leitura_falhou", erro);
    return null;
  }
}

export async function invalidarEsperaCron(): Promise<void> {
  const caminhos = arquivos();
  if (!caminhos) return;
  try {
    // A geração impede uma execução concorrente de restaurar uma espera antiga.
    await gravar(caminhos.pasta, caminhos.geracao, randomUUID());
  } catch (erro) {
    // A operação de negócio já foi persistida; não deve falhar por causa do cache.
    await rm(caminhos.espera, { force: true }).catch(() => {});
    registrarErroOperacional("cron_cache_invalidacao_falhou", erro);
  }
}

export async function registrarProximaVerificacaoCron(geracao: string, agora = new Date()): Promise<void> {
  const caminhos = arquivos();
  if (!caminhos) return;
  try {
    const prisma = await obterPrisma();
    const [notificacao, reserva, mensagem] = await Promise.all([
      prisma.entregaNotificacao.aggregate({
        where: {
          estado: { in: ["PENDENTE", "FALHOU", "PROCESSANDO"] },
          tentativas: { lt: 3 },
          notificacaoReserva: { estado: "AGENDADA" },
        },
        _min: { proximaTentativaEm: true },
      }),
      prisma.reserva.aggregate({
        where: { estado: "AGUARDANDO_PAGAMENTO", expiraEm: { not: null } },
        _min: { expiraEm: true },
      }),
      botWhatsAppEstaHabilitado()
        ? prisma.entregaMensagemWhatsApp.aggregate({
            where: { estado: { in: ["PENDENTE", "FALHOU", "PROCESSANDO"] }, tentativas: { lt: 3 } },
            _min: { proximaTentativaEm: true },
          })
        : null,
    ]);
    const prazos = [notificacao._min.proximaTentativaEm, reserva._min.expiraEm, mensagem?._min.proximaTentativaEm];
    const verificarEm = Math.min(
      agora.getTime() + INTERVALO_CONFERENCIA_MS,
      ...prazos.flatMap((prazo) => prazo ? [prazo.getTime()] : []),
    );
    await gravar(caminhos.pasta, caminhos.espera, JSON.stringify({ geracao, verificarEm, conferidoEm: agora.getTime() }));
  } catch (erro) {
    registrarErroOperacional("cron_cache_gravacao_falhou", erro);
  }
}
