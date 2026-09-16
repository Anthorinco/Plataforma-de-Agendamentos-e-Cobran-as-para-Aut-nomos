import { beforeEach, describe, expect, it, vi } from "vitest";

const d = vi.hoisted(() => ({
  sessao: vi.fn(), perfil: vi.fn(), servicos: vi.fn(), horarios: vi.fn(),
  atualizarSessao: vi.fn(), criarEntrega: vi.fn(), criarReserva: vi.fn(), reservas: vi.fn(),
}));
vi.mock("@/compartilhado/prisma", () => {
  const prisma = {
    sessaoWhatsApp: { findUnique: d.sessao, updateMany: d.atualizarSessao },
    perfilProfissional: { findUnique: d.perfil },
    servico: { findMany: d.servicos },
    reserva: { findMany: d.reservas },
    eventoWhatsAppRecebido: { create: vi.fn(async () => ({ id: "evento" })), update: vi.fn(), updateMany: vi.fn() },
    integracaoWhatsApp: { update: vi.fn() },
    entregaMensagemWhatsApp: { create: d.criarEntrega },
  };
  return { obterPrisma: () => ({ ...prisma, $transaction: async (fn: (tx: typeof prisma) => unknown) => fn(prisma) }) };
});
vi.mock("@/modulos/agenda/consultas", () => ({ calcularHorariosDisponiveis: d.horarios }));
vi.mock("@/modulos/agenda/ciclo-reserva", () => ({ cicloReserva: { criar: d.criarReserva } }));
vi.mock("@/modulos/integracoes/whatsapp/entregar-mensagem", () => ({ entregarMensagemWhatsApp: vi.fn(async () => "ENVIADA") }));
import { processarEventoWhatsApp } from "@/modulos/integracoes/whatsapp/processar-evento";

async function enviar(etapa: string, texto: string, dadosTemporarios: object = {}) {
  d.sessao.mockResolvedValue({ id: "sessao", etapa, dadosTemporarios, atualizadoEm: new Date(), expiraEm: new Date(Date.now() + 60_000) });
  await processarEventoWhatsApp(
    { id: "integracao", perfilProfissionalId: "perfil", nomeInstancia: "instancia", codigoAtivacaoPublico: "codigo_correto", estado: "CONECTADA", botAtivo: true },
    { instancia: "instancia", mensagemId: "mensagem", numeroTelefone: "5579999999999", texto },
  );
  return d.criarEntrega.mock.calls[0]?.[0].data.texto as string;
}

describe("conversa de agendamento", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    d.perfil.mockResolvedValue({ id: "perfil", slug: "perfil", nomePublico: "Studio", fusoHorario: "America/Maceio" });
    d.atualizarSessao.mockResolvedValue({ count: 1 });
    d.criarEntrega.mockResolvedValue({ id: "entrega" });
    d.horarios.mockResolvedValue([]);
    d.servicos.mockResolvedValue([]);
  });
  it.each(["ESCOLHENDO_SERVICOS", "ESCOLHENDO_DATA", "ESCOLHENDO_HORARIO", "SOLICITANDO_NOME"])("SAIR encerra em %s", async (etapa) => {
    expect(await enviar(etapa, "SAIR")).toContain("Atendimento encerrado");
    expect(d.atualizarSessao).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ etapa: "FINALIZADA" }) }));
    expect(d.criarReserva).not.toHaveBeenCalled();
  });
  it.each(["1abc", "1.5", "1e2", "1,"])("rejeita seleção de serviço %s", async (texto) => {
    expect(await enviar("ESCOLHENDO_SERVICOS", texto, { servicoIds: ["servico"] })).toContain("números exibidos");
    expect(d.servicos).not.toHaveBeenCalled();
  });
  it("rejeita número de horário com sufixo", async () => {
    expect(await enviar("ESCOLHENDO_HORARIO", "1abc", { servicoIds: ["servico"], horariosDisponiveis: ["2026-09-15T12:00:00Z"] })).toContain("números de horário");
    expect(d.atualizarSessao).not.toHaveBeenCalled();
  });
  it.each(["20/09/2026", "20/09/26"])("aceita data brasileira %s", async (texto) => {
    await enviar("ESCOLHENDO_DATA", texto, { servicoIds: ["servico"] });
    expect(d.horarios).toHaveBeenCalledWith("perfil", ["servico"], "2026-09-20");
  });
  it.each(["2026-02-31", "31/02/26"])("rejeita dia inexistente %s antes de consultar agenda", async (texto) => {
    expect(await enviar("ESCOLHENDO_DATA", texto, { servicoIds: ["servico"] })).toContain("data válida");
    expect(d.horarios).not.toHaveBeenCalled();
  });
  it("informa sinal, instruções e prazo real da pré-reserva", async () => {
    d.criarReserva.mockResolvedValue({ estado: "AGUARDANDO_PAGAMENTO", inicio: "2026-09-15T12:00:00Z", precoTotalCentavos: 10000, valorAntecipadoCentavos: 2500, instrucoesCobrancaExterna: "Pix: chave de teste", expiraEm: "2026-09-06T16:30:00Z" });
    const texto = await enviar("SOLICITANDO_NOME", "Maria Silva", { servicoIds: ["servico"], inicio: "2026-09-15T12:00:00Z" });
    expect(texto).toContain("25,00");
    expect(texto).toContain("Pix: chave de teste");
    expect(texto).toContain("13:30");
    expect(texto).toContain("PAGUEI");
  });
  it("orienta recomeçar quando um serviço foi desativado", async () => {
    const texto = await enviar("ESCOLHENDO_SERVICOS", "1", { servicoIds: ["servico-removido"] });
    expect(texto).toContain("não está mais disponível");
    expect(d.atualizarSessao).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ etapa: "MENU_PRINCIPAL" }) }));
  });
  it("entende INÍCIO com acento", async () => {
    expect(await enviar("ESCOLHENDO_DATA", "início")).toContain("Como posso ajudar?");
  });
  it("esclarece que CANCELAR não cancela uma reserva existente", async () => {
    expect(await enviar("ESCOLHENDO_DATA", "CANCELAR")).toContain("Nenhuma reserva existente foi cancelada");
  });
  it("apresenta o estado da reserva em linguagem simples", async () => {
    d.reservas.mockResolvedValue([{ inicio: new Date("2026-09-15T12:00:00Z"), estado: "AGUARDANDO_CONFIRMACAO", servicos: [{ nome: "Corte" }] }]);
    const texto = await enviar("MENU_PRINCIPAL", "RESERVAS");
    expect(texto).toContain("aguardando confirmação do profissional");
    expect(texto).not.toContain("AGUARDANDO_CONFIRMACAO");
  });
  it("permite consultar reservas durante a escolha da data", async () => {
    d.reservas.mockResolvedValue([]);
    expect(await enviar("ESCOLHENDO_DATA", "RESERVAS", { servicoIds: ["servico"] })).toContain("não possui reservas futuras");
    expect(d.horarios).not.toHaveBeenCalled();
  });
  it("explica que a solicitação sem sinal ainda depende de confirmação", async () => {
    d.criarReserva.mockResolvedValue({ estado: "AGUARDANDO_CONFIRMACAO", inicio: "2026-09-15T12:00:00Z" });
    expect(await enviar("SOLICITANDO_NOME", "Maria Silva", { servicoIds: ["servico"], inicio: "2026-09-15T12:00:00Z" })).toContain("Aguarde a confirmação");
  });

});
