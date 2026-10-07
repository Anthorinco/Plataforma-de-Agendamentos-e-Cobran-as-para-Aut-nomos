import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  processarLembretesDiarios: vi.fn(),
}));

vi.mock("@/modulos/notificacoes/processar-lembretes", () => ({
  processarLembretesDiarios: dependencias.processarLembretesDiarios,
}));

import { GET } from "@/app/api/cron/lembretes/route";

describe("cron de lembretes", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-15T06:00:00.000Z"));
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
  });
});
