import { describe, expect, it, vi } from "vitest";

import { calcularHorarioLembrete } from "@/modulos/notificacoes/horario-lembrete";
import { mensagemDecisaoReserva, mensagemNovaReserva } from "@/modulos/notificacoes/mensagens-reserva";

const reserva = {
  clienteNome: "Ana",
  inicio: new Date("2026-10-01T17:00:00.000Z"),
  precoTotalCentavos: 4500,
  tokenPublico: "token-123",
  motivoRecusa: null,
  estado: "CONFIRMADA",
  servicos: [{ nome: "Corte", tipoLocal: "ENDERECO_FIXO" as const }],
  perfilProfissional: {
    nomePublico: "João",
    slug: "joao",
    fusoHorario: "America/Maceio",
    enderecoCompleto: "Rua A, 10",
  },
};

describe("notificações de reserva", () => {
  it("inclui dados reais e link do painel na nova reserva", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://agenda.example");
    const mensagem = mensagemNovaReserva({ ...reserva, estado: "AGUARDANDO_CONFIRMACAO" });
    expect(mensagem).toContain("Ana");
    expect(mensagem).toContain("Corte");
    expect(mensagem).toMatch(/R\$\s*45,00/);
    expect(mensagem).toContain("https://agenda.example/painel");
    vi.unstubAllEnvs();
  });

  it("mostra o motivo e o caminho de reagendamento ao recusar", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://agenda.example");
    const mensagem = mensagemDecisaoReserva({ ...reserva, estado: "RECUSADA", motivoRecusa: "Horário indisponível" });
    expect(mensagem).toContain("Horário indisponível");
    expect(mensagem).toContain("https://agenda.example/p/joao");
    vi.unstubAllEnvs();
  });

  it("inclui local e token ao confirmar", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://agenda.example");
    const mensagem = mensagemDecisaoReserva(reserva);
    expect(mensagem).toContain("Rua A, 10");
    expect(mensagem).toContain("https://agenda.example/reserva/token-123");
    vi.unstubAllEnvs();
  });

  it("agenda duas horas antes e ignora reservas já dentro da janela", () => {
    const agora = new Date("2026-10-01T12:00:00.000Z");
    expect(calcularHorarioLembrete(reserva.inicio, 2, agora)?.toISOString()).toBe("2026-10-01T15:00:00.000Z");
    expect(calcularHorarioLembrete(reserva.inicio, 2, new Date("2026-10-01T16:00:00.000Z"))).toBeNull();
  });
});
