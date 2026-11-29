import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  processarLembretesDiarios: vi.fn(),
  lerEsperaCron: vi.fn(),
  registrarProximaVerificacaoCron: vi.fn(),
  reconciliarConexoesWhatsApp: vi.fn(),
}));

vi.mock("@/modulos/integracoes/whatsapp/reconciliar-conexao", () => ({
  reconciliarConexoesWhatsApp: dependencias.reconciliarConexoesWhatsApp,
}));

vi.mock("@/modulos/notificacoes/processar-lembretes", () => ({
  processarLembretesDiarios: dependencias.processarLembretesDiarios,
}));

vi.mock("@/modulos/notificacoes/espera-cron", () => ({
  lerEsperaCron: dependencias.lerEsperaCron,
  registrarProximaVerificacaoCron: dependencias.registrarProximaVerificacaoCron,
}));

import { GET } from "@/app/api/cron/lembretes/route";

describe("cron de lembretes", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-15T06:00:00.000Z"));
    vi.clearAllMocks();
    dependencias.lerEsperaCron.mockResolvedValue(null);
    dependencias.processarLembretesDiarios.mockResolvedValue({
      examinadas: 2,
      agendadas: 1,
      ignoradas: 1,
      falhas: 0,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("recusa chamadas sem a chave configurada", async () => {
    vi.stubEnv("CRON_SECRET", "");

    const resposta = await GET(
      new Request("http://localhost/api/cron/lembretes"),
    );

    expect(resposta.status).toBe(503);
    expect(dependencias.processarLembretesDiarios).not.toHaveBeenCalled();
  });

  it("recusa uma chave incorreta", async () => {
    vi.stubEnv("CRON_SECRET", "segredo-correto-123");

    const resposta = await GET(
      new Request("http://localhost/api/cron/lembretes", {
        headers: { authorization: "Bearer segredo-incorreto" },
      }),
    );

    expect(resposta.status).toBe(401);
    expect(dependencias.processarLembretesDiarios).not.toHaveBeenCalled();
  });

  it("executa os lembretes com a chave correta", async () => {
    vi.stubEnv("CRON_SECRET", "segredo-correto-123");

    const resposta = await GET(
      new Request("http://localhost/api/cron/lembretes", {
        headers: { authorization: "Bearer segredo-correto-123" },
      }),
    );

    expect(resposta.status).toBe(200);
    expect(dependencias.processarLembretesDiarios).toHaveBeenCalledWith({
      executadoEm: "2026-08-15T06:00:00.000Z",
    });
    expect(dependencias.reconciliarConexoesWhatsApp).toHaveBeenCalledTimes(1);
  });

  it("não executa consultas de lembretes durante uma espera válida", async () => {
    vi.stubEnv("CRON_SECRET", "segredo-correto-123");
    dependencias.lerEsperaCron.mockResolvedValue({ geracao: "atual", verificarEm: Date.now() + 60_000 });

    const resposta = await GET(new Request("http://localhost/api/cron/lembretes", {
      headers: { authorization: "Bearer segredo-correto-123" },
    }));

    expect(resposta.status).toBe(200);
    expect(resposta.headers.get("cache-control")).toBe("no-store");
    expect(await resposta.json()).toMatchObject({ executado: false, motivo: "SEM_TRABALHO_PREVISTO" });
    expect(dependencias.processarLembretesDiarios).not.toHaveBeenCalled();
    expect(dependencias.reconciliarConexoesWhatsApp).not.toHaveBeenCalled();
  });
});
