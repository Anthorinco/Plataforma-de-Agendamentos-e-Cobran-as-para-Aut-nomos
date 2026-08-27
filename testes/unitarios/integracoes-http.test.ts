import { afterEach, describe, expect, it, vi } from "vitest";

import { enviarEmail } from "@/compartilhado/resend";
import { validarTokenTurnstile } from "@/compartilhado/turnstile";

describe("requisições a integrações externas", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("traduz indisponibilidade do Turnstile e configura timeout", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "segredo-turnstile");
    const fetchSimulado = vi
      .fn()
      .mockRejectedValue(new DOMException("tempo esgotado", "TimeoutError"));
    vi.stubGlobal("fetch", fetchSimulado);

    await expect(validarTokenTurnstile("token-valido")).rejects.toMatchObject({
      codigo: "INTEGRACAO_INDISPONIVEL",
    });

    expect(fetchSimulado).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("mantém o Turnstile fechado quando o segredo não está configurado", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");

    await expect(validarTokenTurnstile("token-valido")).rejects.toMatchObject({
      codigo: "INTEGRACAO_INDISPONIVEL",
    });
  });

  it("traduz indisponibilidade do Resend e configura timeout", async () => {
    vi.stubEnv("RESEND_API_KEY", "chave-resend-segura");
    vi.stubEnv("RESEND_FROM_EMAIL", "Agenda <agenda@example.com>");
    const fetchSimulado = vi
      .fn()
      .mockRejectedValue(new TypeError("falha de rede"));
    vi.stubGlobal("fetch", fetchSimulado);

    await expect(
      enviarEmail({
        para: "ana@example.com",
        assunto: "Lembrete",
        texto: "Seu horário está próximo.",
        chaveIdempotencia: "lembrete/reserva-1",
      }),
    ).rejects.toMatchObject({ codigo: "INTEGRACAO_INDISPONIVEL" });

    expect(fetchSimulado).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("rejeita remetente de sandbox @resend.dev quando NODE_ENV é production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "chave-resend-segura");
    vi.stubEnv("RESEND_FROM_EMAIL", "agendaJa <onboarding@resend.dev>");

    await expect(
      enviarEmail({
        para: "ana@example.com",
        assunto: "Lembrete",
        texto: "Seu horário está próximo.",
        chaveIdempotencia: "lembrete/reserva-1",
      }),
    ).rejects.toMatchObject({
      codigo: "INTEGRACAO_INDISPONIVEL",
      message: expect.stringContaining("resend.dev não pode ser usado em produção"),
    });
  });
});
