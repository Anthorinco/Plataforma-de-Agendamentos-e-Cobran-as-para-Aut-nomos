import { Prisma } from "@/gerado/prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const d = vi.hoisted(() => ({ reserva: vi.fn(), criar: vi.fn() }));
vi.mock("@/compartilhado/prisma", () => ({ obterPrisma: () => ({ reserva: { findUnique: d.reserva }, avaliacao: { create: d.criar } }) }));
vi.mock("@/compartilhado/roteamento-bancos", () => ({ executarAcaoNoBanco: (_: unknown, executar: () => unknown) => executar() }));
vi.mock("@/compartilhado/limite-publico", () => ({ registrarTentativaPublica: vi.fn(), obterHashOrigemAtual: vi.fn() }));
vi.mock("@/compartilhado/turnstile", () => ({ validarTokenTurnstile: vi.fn() }));
vi.mock("@/modulos/perfis/consultas", () => ({ obterPerfilPublicavelPorSlug: async () => ({ id: "perfil" }) }));
import { enviarAvaliacaoAction } from "@/modulos/avaliacoes/acoes";

const entrada = { perfilSlug: "studio", nomeAutor: "Ana Silva", nota: 5 as const, comentario: "Ótimo atendimento", tokenTurnstile: "captcha-sintetico", tokenReserva: "d1342966-27c1-48ad-8728-045a3819acde" };

describe("avaliação vinculada a um único atendimento concluído", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    d.reserva.mockResolvedValue({ id: "reserva", perfilProfissionalId: "perfil", estado: "CONCLUIDA" });
  });
  it("vincula a primeira avaliação e recusa a repetição concorrente P2002", async () => {
    let gravada = false;
    d.criar.mockImplementation(async ({ data }) => {
      if (gravada) throw new Prisma.PrismaClientKnownRequestError("duplicada", { code: "P2002", clientVersion: "7.10.0" });
      gravada = true;
      return { ...data, id: "avaliacao", publicadaEm: new Date("2026-10-24T12:00:00Z") };
    });
    const resultados = await Promise.all([enviarAvaliacaoAction(entrada), enviarAvaliacaoAction(entrada)]);
    expect(resultados.filter(({ sucesso }) => sucesso)).toHaveLength(1);
    expect(resultados.find(({ sucesso }) => !sucesso)).toMatchObject({ sucesso: false, erro: { codigo: "DADOS_INVALIDOS", mensagem: "Este atendimento já foi avaliado." } });
    expect(d.criar).toHaveBeenCalledWith({ data: expect.objectContaining({ reservaId: "reserva", perfilProfissionalId: "perfil" }) });
  });
  it.each([
    null,
    { id: "reserva", perfilProfissionalId: "outro", estado: "CONCLUIDA" },
    { id: "reserva", perfilProfissionalId: "perfil", estado: "CONFIRMADA" },
    { id: "reserva", perfilProfissionalId: "perfil", estado: "CANCELADA" },
  ])("não grava avaliação sem atendimento elegível: %j", async (reserva) => {
    d.reserva.mockResolvedValue(reserva);
    expect(await enviarAvaliacaoAction(entrada)).toMatchObject({ sucesso: false, erro: { codigo: "DADOS_INVALIDOS" } });
    expect(d.criar).not.toHaveBeenCalled();
  });
  it("exige o comprovante de atendimento", async () => {
    expect(await enviarAvaliacaoAction({ ...entrada, tokenReserva: null })).toMatchObject({ sucesso: false, erro: { codigo: "DADOS_INVALIDOS" } });
    expect(d.reserva).not.toHaveBeenCalled();
    expect(d.criar).not.toHaveBeenCalled();
  });
});
