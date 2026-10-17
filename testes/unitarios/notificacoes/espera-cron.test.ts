import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const banco = vi.hoisted(() => ({ notificacoes: vi.fn(), reservas: vi.fn(), mensagens: vi.fn() }));
vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    entregaNotificacao: { aggregate: banco.notificacoes },
    reserva: { aggregate: banco.reservas },
    entregaMensagemWhatsApp: { aggregate: banco.mensagens },
  }),
}));

import { invalidarEsperaCron, lerEsperaCron, registrarProximaVerificacaoCron } from "@/modulos/notificacoes/espera-cron";

describe("espera do cron no disco compartilhado", () => {
  let pasta: string;
  const agora = new Date("2026-10-17T12:00:00Z");

  beforeEach(async () => {
    pasta = await mkdtemp(join(tmpdir(), "agendaja-cron-"));
    vi.stubEnv("CRON_CACHE_DIR", pasta);
    vi.stubEnv("DATABASE_URL", "postgresql://exemplo.invalid/teste");
    vi.stubEnv("WHATSAPP_BOT_ENABLED", "true");
    banco.notificacoes.mockResolvedValue({ _min: { proximaTentativaEm: null } });
    banco.reservas.mockResolvedValue({ _min: { expiraEm: null } });
    banco.mensagens.mockResolvedValue({ _min: { proximaTentativaEm: null } });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(pasta, { recursive: true, force: true });
  });

  it("confere em uma hora quando não há tarefas, e antecipa para o primeiro prazo", async () => {
    await registrarProximaVerificacaoCron("", agora);
    expect((await lerEsperaCron(agora))?.verificarEm).toBe(agora.getTime() + 60 * 60_000);

    const vencimento = new Date(agora.getTime() + 20 * 60_000);
    banco.reservas.mockResolvedValue({ _min: { expiraEm: vencimento } });
    await registrarProximaVerificacaoCron("", agora);
    expect((await lerEsperaCron(agora))?.verificarEm).toBe(vencimento.getTime());

    const mensagem = new Date(agora.getTime() + 60_000);
    banco.mensagens.mockResolvedValue({ _min: { proximaTentativaEm: mensagem } });
    await registrarProximaVerificacaoCron("", agora);
    expect((await lerEsperaCron(agora))?.verificarEm).toBe(mensagem.getTime());
  });

  it("uma nova tarefa invalida inclusive uma gravação concorrente com geração antiga", async () => {
    const anterior = await lerEsperaCron(agora);
    await invalidarEsperaCron();
    await registrarProximaVerificacaoCron(anterior!.geracao, agora);
    const atual = await lerEsperaCron(agora);
    expect(atual?.verificarEm).toBe(0);
    expect(atual?.geracao).not.toBe(anterior?.geracao);
  });
});
