import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";

const d = vi.hoisted(() => ({
  sessao: vi.fn(), perfil: vi.fn(), servicos: vi.fn(), horarios: vi.fn(),
  atualizarSessao: vi.fn(), criarEntrega: vi.fn(), criarReserva: vi.fn(), reservas: vi.fn(),
  equipe: vi.fn(),
  erroTransacao: null as unknown,
  buscarIntegracao: vi.fn(),
}));
vi.mock("@/compartilhado/prisma", () => {
  const prisma = {
    sessaoWhatsApp: { findUnique: d.sessao, updateMany: d.atualizarSessao },
    perfilProfissional: { findUnique: d.perfil },
    servico: { findMany: d.servicos },
    membroEquipe: { findMany: d.equipe },
    reserva: { findMany: d.reservas },
    eventoWhatsAppRecebido: { create: vi.fn(async () => ({ id: "evento" })), update: vi.fn(), updateMany: vi.fn() },
    integracaoWhatsApp: { update: vi.fn(), findUnique: d.buscarIntegracao },
    entregaMensagemWhatsApp: { create: d.criarEntrega },
  };
  return { obterPrisma: () => ({ ...prisma, $transaction: async (fn: (tx: typeof prisma) => unknown) => {
    if (d.erroTransacao) { const erro = d.erroTransacao; d.erroTransacao = null; throw erro; }
    return fn(prisma);
  } }) };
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
    d.erroTransacao = null;
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-25T18:12:00Z"));
    d.perfil.mockResolvedValue({ id: "perfil", slug: "perfil", nomePublico: "Studio", fusoHorario: "America/Maceio" });
    d.atualizarSessao.mockResolvedValue({ count: 1 });
    d.criarEntrega.mockResolvedValue({ id: "entrega" });
    d.horarios.mockResolvedValue([]);
    d.servicos.mockResolvedValue([]);
    d.equipe.mockResolvedValue([]);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
  it("pergunta o profissional depois de escolher os serviços", async () => {
    d.servicos.mockResolvedValue([{ id: "corte", nome: "Corte", duracaoMinutos: 30, intervaloAposMinutos: 0, precoCentavos: 3000, regraCobranca: "PRESENCIAL", tipoLocal: "ENDERECO_FIXO" }]);
    d.equipe.mockResolvedValue([{ id: "ana", nome: "Ana", ativo: true, atendeTodosServicos: true, servicos: [] }]);
    const texto = await enviar("ESCOLHENDO_SERVICOS", "1", { servicoIds: ["corte"] });
    expect(texto).toContain("1 — Sem preferência");
    expect(texto).toContain("2 — Ana");
    expect(d.atualizarSessao).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ etapa: "ESCOLHENDO_PROFISSIONAL" }) }));
  });
  it("escolhe pelo nome e conserva o profissional até a criação da reserva", async () => {
    d.equipe.mockResolvedValue([{ id: "ana", nome: "Ana", ativo: true, atendeTodosServicos: true, servicos: [] }]);
    expect(await enviar("ESCOLHENDO_PROFISSIONAL", "Ana", { servicoIds: ["corte"], membroEquipeIds: ["ana"] })).toContain("Profissional escolhido: Ana");
    const escolha = { servicoIds: ["corte"], membroEquipeId: "ana", membroEquipeNome: "Ana" };
    d.atualizarSessao.mockClear();
    await enviar("ESCOLHENDO_HORARIO", "1", { ...escolha, horariosDisponiveis: ["2026-10-09T12:00:00Z"] });
    expect(d.atualizarSessao).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ dadosTemporarios: expect.objectContaining({ membroEquipeId: "ana" }) }) }));
    d.criarReserva.mockResolvedValue({ estado: "AGUARDANDO_CONFIRMACAO", inicio: "2026-10-09T12:00:00Z", membroEquipe: { id: "ana", nome: "Ana" } });
    d.criarEntrega.mockClear();
    expect(await enviar("SOLICITANDO_NOME", "Cliente Silva", { ...escolha, inicio: "2026-10-09T12:00:00Z" })).toContain("Profissional: Ana");
    expect(d.criarReserva).toHaveBeenCalledWith(expect.objectContaining({ dados: expect.objectContaining({ membroEquipeId: "ana" }) }));
  });
  it("sem preferência limpa a escolha anterior e consulta a equipe", async () => {
    d.equipe.mockResolvedValue([{ id: "ana", nome: "Ana", ativo: true, atendeTodosServicos: true, servicos: [] }]);
    await enviar("ESCOLHENDO_PROFISSIONAL", "1", { servicoIds: ["corte"], membroEquipeId: "ana" });
    expect(d.atualizarSessao).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ dadosTemporarios: { servicoIds: ["corte"], membroEquipeId: null } }) }));
  });
  it("filtra pelo profissional escolhido ao consultar uma data", async () => {
    await enviar("ESCOLHENDO_DATA", "09/10/2026", { servicoIds: ["corte"], membroEquipeId: "ana" });
    expect(d.horarios).toHaveBeenCalledWith("perfil", ["corte"], "2026-10-09", null, "ana");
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
    expect(d.horarios).toHaveBeenCalledWith("perfil", ["servico"], "2026-09-20", null, null);
  });
  it.each(["2026-02-31", "31/02/26"])("rejeita dia inexistente %s antes de consultar agenda", async (texto) => {
    expect(await enviar("ESCOLHENDO_DATA", texto, { servicoIds: ["servico"] })).toContain("data válida");
    expect(d.horarios).not.toHaveBeenCalled();
  });
  it.each(["hoje", "HOJE", "hj", "pra hoje"])("aceita %s e consulta horários de hoje", async (texto) => {
    d.horarios.mockResolvedValue([{ inicio: "2026-09-25T20:00:00.000Z" }]);
    const resposta = await enviar("ESCOLHENDO_DATA", texto, { servicoIds: ["servico"] });
    expect(d.horarios).toHaveBeenCalledWith("perfil", ["servico"], "2026-09-25", null, null);
    expect(resposta).toContain("Escolha um dos horários disponíveis");
  });
  it.each(["amanhã", "amanha", "pra amanhã"])("aceita %s e consulta horários de amanhã", async (texto) => {
    d.horarios.mockResolvedValue([{ inicio: "2026-09-26T20:00:00.000Z" }]);
    const resposta = await enviar("ESCOLHENDO_DATA", texto, { servicoIds: ["servico"] });
    expect(d.horarios).toHaveBeenCalledWith("perfil", ["servico"], "2026-09-26", null, null);
    expect(resposta).toContain("Escolha um dos horários disponíveis");
  });
  it("oferece amanhã proativamente quando não há mais horários hoje", async () => {
    d.horarios.mockResolvedValue([]);
    const resposta = await enviar("ESCOLHENDO_DATA", "hoje", { servicoIds: ["servico"] });
    expect(resposta).toContain("Não há mais horários disponíveis para hoje.");
    expect(resposta).toContain("Que tal agendar para amanhã");
    expect(resposta).toContain("Envie *AMANHÃ*");
  });
  it("aceita data e horário combinados como 'hoje às 17h'", async () => {
    d.horarios.mockResolvedValue([
      { inicio: "2026-09-25T13:00:00.000Z" }, // 10:00 Maceió
      { inicio: "2026-09-25T20:00:00.000Z" }, // 17:00 Maceió
    ]);
    const resposta = await enviar("ESCOLHENDO_DATA", "hoje às 17h", { servicoIds: ["servico"] });
    expect(resposta).toContain("Horário escolhido: 25/09/2026, 17:00");
    expect(resposta).toContain("informe seu nome completo");
    expect(d.atualizarSessao).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          etapa: "SOLICITANDO_NOME",
          dadosTemporarios: expect.objectContaining({
            inicio: "2026-09-25T20:00:00.000Z",
          }),
        }),
      }),
    );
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
  it("informa intervalo de atendimento e aceita horário digitado", async () => {
    d.horarios.mockResolvedValue([
      { inicio: "2026-09-26T12:00:00.000Z" }, // 09:00 Maceio
      { inicio: "2026-09-26T12:30:00.000Z" }, // 09:30 Maceio
      { inicio: "2026-09-26T20:00:00.000Z" }, // 17:00 Maceio
    ]);
    const respostaData = await enviar("ESCOLHENDO_DATA", "26/09/2026", { servicoIds: ["servico"] });
    expect(respostaData).toContain("💡 Nossos atendimentos iniciam de 30 em 30 minutos.");
    expect(respostaData).toContain("digite diretamente o horário");
    expect(d.atualizarSessao).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          etapa: "ESCOLHENDO_HORARIO",
          dadosTemporarios: expect.objectContaining({
            horariosDisponiveis: [
              "2026-09-26T12:00:00.000Z",
              "2026-09-26T12:30:00.000Z",
              "2026-09-26T20:00:00.000Z",
            ],
            intervaloMinutos: 30,
          }),
        }),
      }),
    );
  });

  it("aceita horário da tarde digitado diretamente como 17h ou 5 horas", async () => {
    const dados = {
      servicoIds: ["servico"],
      horariosDisponiveis: [
        "2026-09-26T12:00:00.000Z", // 09:00
        "2026-09-26T20:00:00.000Z", // 17:00
      ],
      intervaloMinutos: 30,
    };
    const resposta = await enviar("ESCOLHENDO_HORARIO", "5 horas", dados);
    expect(resposta).toContain("Horário escolhido: 26/09/2026, 17:00");
    expect(resposta).toContain("informe seu nome completo");
    expect(d.atualizarSessao).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          etapa: "SOLICITANDO_NOME",
          dadosTemporarios: expect.objectContaining({
            inicio: "2026-09-26T20:00:00.000Z",
          }),
        }),
      }),
    );
  });

  it("arredonda 10:10 para 10:00 quando de 30 em 30 min e pede confirmação explícita", async () => {
    const dados = {
      servicoIds: ["servico"],
      horariosDisponiveis: [
        "2026-09-26T13:00:00.000Z", // 10:00 Maceio
        "2026-09-26T13:30:00.000Z", // 10:30 Maceio
      ],
      intervaloMinutos: 30,
    };
    const resposta = await enviar("ESCOLHENDO_HORARIO", "10:10", dados);
    expect(resposta).toContain("Arredondei para as 10:00 porque não temos horário disponível às 10:10");
    expect(resposta).toContain("nossos atendimentos iniciam de 30 em 30 minutos");
    expect(resposta).toContain("Esse horário às 10:00 fica bom para você?");
    expect(resposta).toContain("Envie *SIM* para confirmar");
    expect(d.atualizarSessao).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          etapa: "CONFIRMANDO_ARREDONDAMENTO",
          dadosTemporarios: expect.objectContaining({
            horarioSugerido: "2026-09-26T13:00:00.000Z",
            horarioDigitado: "10:10",
          }),
        }),
      }),
    );
  });

  it("confirma arredondamento quando cliente responde SIM", async () => {
    const dados = {
      servicoIds: ["servico"],
      horarioSugerido: "2026-09-26T13:00:00.000Z",
      horarioDigitado: "10:10",
      intervaloMinutos: 30,
      horariosDisponiveis: [
        "2026-09-26T13:00:00.000Z",
        "2026-09-26T13:30:00.000Z",
      ],
    };
    const resposta = await enviar("CONFIRMANDO_ARREDONDAMENTO", "SIM", dados);
    expect(resposta).toContain("Horário confirmado: 26/09/2026, 10:00");
    expect(resposta).toContain("informe seu nome completo");
    expect(d.atualizarSessao).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          etapa: "SOLICITANDO_NOME",
          dadosTemporarios: expect.objectContaining({
            inicio: "2026-09-26T13:00:00.000Z",
          }),
        }),
      }),
    );
  });

  it("permite digitar outro horário durante CONFIRMANDO_ARREDONDAMENTO", async () => {
    const dados = {
      servicoIds: ["servico"],
      horarioSugerido: "2026-09-26T13:00:00.000Z",
      horarioDigitado: "10:10",
      intervaloMinutos: 30,
      horariosDisponiveis: [
        "2026-09-26T13:00:00.000Z", // 10:00
        "2026-09-26T13:30:00.000Z", // 10:30
      ],
    };
    const resposta = await enviar("CONFIRMANDO_ARREDONDAMENTO", "10:30", dados);
    expect(resposta).toContain("Horário escolhido: 26/09/2026, 10:30");
    expect(resposta).toContain("informe seu nome completo");
  });

  it("entende data sem ano usando o calendário local do profissional", async () => {
    await enviar("ESCOLHENDO_DATA", "25/09", { servicoIds: ["servico"] });
    expect(d.horarios).toHaveBeenCalledWith("perfil", ["servico"], "2026-09-25", null, null);
  });
  it("mantém a grade inteira para escolher um horário além das primeiras 16 opções", async () => {
    const horarios = Array.from({ length: 20 }, (_, indice) => ({ inicio: new Date(Date.UTC(2026, 8, 26, 12, indice * 30)).toISOString() }));
    d.horarios.mockResolvedValue(horarios);
    await enviar("ESCOLHENDO_DATA", "26/09", { servicoIds: ["servico"] });
    const dados = d.atualizarSessao.mock.calls[0][0].data.dadosTemporarios;
    expect(dados.horariosDisponiveis).toEqual(horarios.map(({ inicio }) => inicio));
    d.atualizarSessao.mockClear(); d.criarEntrega.mockClear();
    expect(await enviar("ESCOLHENDO_HORARIO", "18h", dados)).toContain("18:00");
    expect(d.atualizarSessao).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ etapa: "SOLICITANDO_NOME", dadosTemporarios: expect.objectContaining({ inicio: "2026-09-26T21:00:00.000Z" }) }) }));
  });
  it.each(["NÃO", "OUTRO"])("%s recusa arredondamento sem criar reserva", async (texto) => {
    await enviar("CONFIRMANDO_ARREDONDAMENTO", texto, { servicoIds: ["servico"], horarioSugerido: "2026-09-26T13:00:00Z", horariosDisponiveis: ["2026-09-26T13:00:00Z"] });
    expect(d.atualizarSessao).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ etapa: "ESCOLHENDO_HORARIO" }) }));
    expect(d.criarReserva).not.toHaveBeenCalled();
  });

  it.each(["23P01", "40P01", "40001"])("conflito Prisma %s no ciclo real vira resposta do bot e HTTP 200", async (code) => {
    d.perfil.mockResolvedValue({
      id: "perfil", slug: "studio", nomePublico: "Studio", categoria: "BARBEARIA", telefoneWhatsapp: "5579999999999", cidade: "Lagarto", estado: "SE", fusoHorario: "America/Maceio",
      instrucoesCobrancaExterna: null, servicos: [{ regraCobranca: "PRESENCIAL" }], janelasAtendimento: [{ id: "janela" }],
      assinatura: { estado: "ATIVA", fimTeste: new Date("2026-01-01"), fimPeriodoAtual: new Date("2099-01-01") },
    });
    const real = await vi.importActual<typeof import("@/modulos/agenda/ciclo-reserva")>("@/modulos/agenda/ciclo-reserva");
    d.erroTransacao = { code: "P2010", meta: { code } };
    d.criarReserva.mockImplementationOnce(real.cicloReserva.criar);
    vi.stubEnv("WHATSAPP_BOT_ENABLED", "true");
    const segredo = "segredo_sintetico_do_webhook_1234567890";
    d.buscarIntegracao.mockResolvedValue({ id: "integracao", perfilProfissionalId: "perfil", nomeInstancia: "instancia", codigoAtivacaoPublico: "codigo_correto", estado: "CONECTADA", botAtivo: true, segredoWebhookHash: createHash("sha256").update(segredo).digest("hex") });
    d.sessao.mockResolvedValue({ id: "sessao", etapa: "SOLICITANDO_NOME", dadosTemporarios: { servicoIds: ["servico"], inicio: "2026-09-26T13:00:00Z" }, atualizadoEm: new Date(), expiraEm: new Date(Date.now() + 60_000) });
    const { POST } = await import("@/app/api/webhooks/whatsapp/route");
    const resposta = await POST(new Request("https://app.example.invalid/api/webhooks/whatsapp", {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${segredo}` },
      body: JSON.stringify({ event: "messages.upsert", instance: "instancia", data: { key: { remoteJid: "5579999999999@s.whatsapp.net", fromMe: false, id: "mensagem" }, message: { conversation: "Ana Silva" } } }),
    }));
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ estado: "processado" });
    const texto = d.criarEntrega.mock.calls[0][0].data.texto;
    expect(texto).toMatch(/horário não está mais disponível|dados mudaram/);
    expect(texto).not.toMatch(/P2010|23P01|40P01|40001/);
    expect(d.criarEntrega).toHaveBeenCalledOnce();
  });
});
