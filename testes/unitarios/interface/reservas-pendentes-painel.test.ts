import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  proteger: vi.fn(),
  exigirPerfil: vi.fn(),
  obterPerfil: vi.fn(),
  obterAssinatura: vi.fn(),
  buscarReservas: vi.fn(),
  decidir: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: { protect: dependencias.proteger },
}));
vi.mock("next/cache", () => ({
  revalidatePath: dependencias.revalidatePath,
}));
vi.mock("@/compartilhado/acesso-profissional", () => ({
  exigirPerfilProfissional: dependencias.exigirPerfil,
}));
vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({ reserva: { findMany: dependencias.buscarReservas } }),
}));
vi.mock("@/modulos/perfis/acoes", () => ({
  obterMeuPerfilProfissionalAction: dependencias.obterPerfil,
}));
vi.mock("@/modulos/assinaturas/acoes", () => ({
  obterMinhaAssinaturaAction: dependencias.obterAssinatura,
}));
vi.mock("@/modulos/agenda/ciclo-reserva", () => ({
  cicloReserva: { decidir: dependencias.decidir },
}));

import PaginaInicialPainel from "@/app/painel/page";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import {
  decidirReservaAction,
  listarMinhasReservasPendentesAction,
} from "@/modulos/agenda/acoes";
import { paraReservaDTO } from "@/modulos/agenda/consultas";

type RegistroReserva = Parameters<typeof paraReservaDTO>[0];
type FiltroReserva = {
  perfilProfissionalId?: string;
  estado?: string | { in: readonly string[] };
  inicio?: { gte?: Date; lt?: Date };
  fim?: { gt?: Date };
};

function criarReserva(
  id: string,
  inicio: string,
  estado: RegistroReserva["estado"] = "AGUARDANDO_CONFIRMACAO",
  perfilProfissionalId = "perfil-1",
): RegistroReserva {
  return {
    id,
    tokenPublico: `token-${id}`,
    perfilProfissionalId,
    membroEquipeId: null,
    membroEquipeNome: null,
    chaveIdempotenciaOrigem: null,
    clienteClerkUsuarioId: null,
    clienteNome: id,
    clienteEmail: "cliente@example.com",
    clienteTelefoneWhatsapp: "+5582999991234",
    estado,
    inicio: new Date(inicio),
    fim: new Date(new Date(inicio).getTime() + 3_600_000),
    observacoes: null,
    precoTotalCentavos: 5_000,
    valorAntecipadoCentavos: 0,
    instrucoesCobrancaExterna: null,
    pagamentoInformadoEm: null,
    pagamentoConfirmadoEm: null,
    pagamentoPresencialConfirmado: false,
    expiraEm: null,
    motivoRecusa: null,
    criadoEm: new Date("2026-09-01T12:00:00.000Z"),
    atualizadoEm: new Date("2026-09-01T12:00:00.000Z"),
    perfilProfissional: {
      slug: "barbearia-do-joao",
      nomePublico: "João",
      telefoneWhatsapp: "+5582988881234",
      fusoHorario: "America/Maceio",
    },
    servicos: [],
    solicitacoesAlteracao: [],
  };
}

const reservas = [
  criarReserva("Bia em três semanas", "2026-09-25T13:00:00.000Z"),
  criarReserva("Ana em duas semanas", "2026-09-18T01:00:00.000Z"),
  criarReserva("Confirmada nesta semana", "2026-09-05T13:00:00.000Z", "CONFIRMADA"),
  criarReserva("Confirmada futura", "2026-09-19T13:00:00.000Z", "CONFIRMADA"),
  criarReserva("Cliente aguardando pagamento", "2026-09-19T14:00:00.000Z", "AGUARDANDO_PAGAMENTO"),
  criarReserva("Reserva passada", "2026-08-01T13:00:00.000Z"),
  criarReserva("Outro profissional", "2026-09-19T13:00:00.000Z", "AGUARDANDO_CONFIRMACAO", "perfil-2"),
];

function filtrarReservas({ where }: { where: FiltroReserva }, fonte = reservas) {
  return fonte
    .filter((reserva) =>
      (!where.perfilProfissionalId || reserva.perfilProfissionalId === where.perfilProfissionalId) &&
      (!where.estado || (typeof where.estado === "string"
        ? reserva.estado === where.estado
        : where.estado.in.includes(reserva.estado))) &&
      (!where.inicio?.gte || reserva.inicio >= where.inicio.gte) &&
      (!where.inicio?.lt || reserva.inicio < where.inicio.lt) &&
      (!where.fim?.gt || reserva.fim > where.fim.gt),
    )
    .sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}

describe("reservas pendentes no início do painel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-04T12:00:00.000Z"));
    dependencias.exigirPerfil.mockResolvedValue({ id: "perfil-1" });
    dependencias.obterPerfil.mockResolvedValue({
      sucesso: true,
      dados: {
        nomePublico: "João",
        slug: "barbearia-do-joao",
        fusoHorario: "America/Maceio",
        pendencias: [],
      },
    });
    dependencias.obterAssinatura.mockResolvedValue({
      sucesso: true,
      dados: { somenteLeitura: false },
    });
    dependencias.buscarReservas.mockImplementation(filtrarReservas);
  });

  afterEach(() => vi.useRealTimers());

  it("mostra pendências de duas e três semanas antes do resumo semanal, com ações e fuso do perfil", async () => {
    const html = renderToStaticMarkup(await PaginaInicialPainel());

    expect(html).toContain("Reservas aguardando sua confirmação (2)");
    expect(html).toContain("Ana em duas semanas");
    expect(html).toContain("Bia em três semanas");
    expect(html).toContain("17 de set. de 2026, 22:00");
    expect(html).toContain("Confirmar");
    expect(html).toContain("Recusar");
    expect(html.indexOf("Ana em duas semanas")).toBeLessThan(html.indexOf("Bia em três semanas"));
    expect(html.indexOf("Bia em três semanas")).toBeLessThan(html.indexOf("Resumo financeiro"));
    expect(html).toContain("Confirmada nesta semana");
    expect(html).not.toContain("Confirmada futura");
    expect(html).not.toContain("Cliente aguardando pagamento");
    expect(html).not.toContain("Reserva passada");
    expect(html).not.toContain("Outro profissional");
  });

  it("consulta somente pendências futuras do profissional autenticado, sem data final nem limite de quantidade", async () => {
    const resultado = await listarMinhasReservasPendentesAction();

    expect(resultado).toMatchObject({
      sucesso: true,
      dados: [
        { id: "Ana em duas semanas", permissoes: { podeConfirmar: true, podeRecusar: true } },
        { id: "Bia em três semanas" },
      ],
    });
    expect(dependencias.exigirPerfil).toHaveBeenCalledWith(false);
    const consulta = dependencias.buscarReservas.mock.calls[0][0];
    expect(consulta.where).toEqual({
      perfilProfissionalId: "perfil-1",
      estado: "AGUARDANDO_CONFIRMACAO",
      inicio: { gte: new Date("2026-09-04T12:00:00.000Z") },
    });
    expect(consulta.orderBy).toEqual([{ inicio: "asc" }, { id: "asc" }]);
    expect(consulta.take).toBeUndefined();
  });

  it("não consulta reservas sem autenticação", async () => {
    dependencias.exigirPerfil.mockRejectedValueOnce(
      new ErroAplicacao("NAO_AUTENTICADO", "Entre na sua conta."),
    );

    expect(await listarMinhasReservasPendentesAction()).toMatchObject({
      sucesso: false,
      erro: { codigo: "NAO_AUTENTICADO" },
    });
    expect(dependencias.buscarReservas).not.toHaveBeenCalled();
  });

  it("oculta o alerta quando não existem reservas pendentes", async () => {
    dependencias.buscarReservas.mockResolvedValue([]);

    const html = renderToStaticMarkup(await PaginaInicialPainel());

    expect(html).not.toContain("Reservas aguardando sua confirmação");
    expect(html).not.toContain("Não foi possível carregar as reservas pendentes");
    expect(html).toContain("Próximos atendimentos");
  });

  it("mostra apenas os quatro próximos ativos, atravessa a semana e preserva o financeiro semanal", async () => {
    vi.setSystemTime(new Date("2026-09-06T12:00:00.000Z"));
    const expirada = criarReserva("Pagamento expirado", "2026-09-07T12:00:00.000Z", "AGUARDANDO_PAGAMENTO");
    expirada.expiraEm = new Date("2026-09-06T11:00:00.000Z");
    const fonte = [
      criarReserva("Quinto ativo", "2026-09-11T12:00:00.000Z", "CONFIRMADA"),
      criarReserva("Fora da janela", "2026-09-13T12:00:00.000Z", "CONFIRMADA"),
      criarReserva("Primeiro ativo", "2026-09-06T12:00:00.000Z", "CONFIRMADA"),
      criarReserva("Segundo ativo", "2026-09-07T13:00:00.000Z", "AGUARDANDO_PAGAMENTO"),
      criarReserva("Terceiro ativo", "2026-09-08T13:00:00.000Z", "AGUARDANDO_CONFIRMACAO"),
      criarReserva("Quarto ativo", "2026-09-09T13:00:00.000Z", "ALTERACAO_SOLICITADA"),
      criarReserva("Passado", "2026-09-05T12:00:00.000Z", "CONFIRMADA"),
      criarReserva("Em andamento", "2026-09-06T11:30:00.000Z", "CONFIRMADA"),
      ...(["CANCELADA", "RECUSADA", "CONCLUIDA", "EXPIRADA", "NAO_COMPARECEU"] as const)
        .map((estado) => criarReserva(`Terminal ${estado}`, "2026-09-07T12:00:00.000Z", estado)),
      expirada,
      criarReserva("Outro perfil", "2026-09-07T12:00:00.000Z", "CONFIRMADA", "perfil-2"),
    ];
    dependencias.buscarReservas.mockImplementation((consulta) => filtrarReservas(consulta, fonte));

    const html = renderToStaticMarkup(await PaginaInicialPainel());
    const card = html.slice(html.indexOf("Próximos atendimentos"), html.indexOf("Resumo financeiro"));

    const nomes = ["Primeiro ativo", "Segundo ativo", "Terceiro ativo", "Quarto ativo"];
    for (const nome of nomes) expect(card).toContain(nome);
    for (let i = 1; i < nomes.length; i++) {
      expect(card.indexOf(nomes[i - 1])).toBeLessThan(card.indexOf(nomes[i]));
    }
    for (const nome of ["Quinto ativo", "Fora da janela", "Passado", "Em andamento", "Terminal", "Pagamento expirado", "Outro perfil"]) {
      expect(card).not.toContain(nome);
    }
    const consultas = dependencias.buscarReservas.mock.calls.map(([consulta]) => consulta.where as FiltroReserva);
    expect(consultas).toContainEqual(expect.objectContaining({
      perfilProfissionalId: "perfil-1",
      inicio: { lt: new Date("2026-09-07T03:00:00.000Z") },
      fim: { gt: new Date("2026-08-31T03:00:00.000Z") },
      estado: undefined,
    }));
    const inicioFinanceiro = html.indexOf('aria-label="Resumo financeiro');
    const financeiro = html.slice(inicioFinanceiro, html.indexOf("</section>", inicioFinanceiro));
    expect(financeiro).toContain("R$ 150,00");
  });

  it("mostra erro da consulta futura sem anunciar agenda vazia nem ocultar o financeiro", async () => {
    dependencias.buscarReservas.mockImplementation((consulta: { where: FiltroReserva }) => {
      if (consulta.where.fim?.gt?.getTime() === Date.parse("2026-09-04T12:00:00.000Z")) {
        throw new ErroAplicacao("ERRO_INTERNO", "Próximos indisponíveis.");
      }
      return filtrarReservas(consulta);
    });

    const html = renderToStaticMarkup(await PaginaInicialPainel());

    expect(html).toContain("Próximos indisponíveis.");
    expect(html).not.toContain("Nenhum atendimento agendado para os próximos 7 dias");
    expect(html).toContain("Resumo financeiro");
    expect(html).toContain("R$ 50,00");
  });

  it.each(["inativa", "indisponível"])(
    "mantém pendências visíveis e bloqueia decisões com assinatura %s",
    async (estado) => {
      dependencias.obterAssinatura.mockResolvedValueOnce(
        estado === "inativa"
          ? { sucesso: true, dados: { somenteLeitura: true } }
          : { sucesso: false, erro: { codigo: "ERRO_INTERNO", mensagem: "Assinatura indisponível.", campos: [] } },
      );

      const html = renderToStaticMarkup(await PaginaInicialPainel());

      expect(html).toContain("Reservas aguardando sua confirmação (2)");
      expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(4);
    },
  );

  it("mostra falha de consulta sem tratar o erro como ausência de pendências", async () => {
    dependencias.buscarReservas.mockImplementation((consulta: { where: FiltroReserva }) => {
      if (consulta.where.estado === "AGUARDANDO_CONFIRMACAO") {
        throw new ErroAplicacao("ERRO_INTERNO", "Pendências indisponíveis.");
      }
      return filtrarReservas(consulta);
    });

    const html = renderToStaticMarkup(await PaginaInicialPainel());

    expect(html).toContain("Não foi possível carregar as reservas pendentes");
    expect(html).toContain("Pendências indisponíveis.");
    expect(html).toContain("Recarregue a página");
    expect(html).toContain("Confirmada nesta semana");
  });

  it.each(["CONFIRMAR", "RECUSAR"] as const)(
    "%s usa o ciclo existente e atualiza o início do painel e a agenda",
    async (decisao) => {
      const dados = {
        reservaId: "cm0reserva0000000000000001",
        decisao,
        motivo: decisao === "RECUSAR" ? "Não poderei atender neste horário." : null,
      };
      const reservaDecidida = paraReservaDTO(
        criarReserva(dados.reservaId, "2026-09-18T13:00:00.000Z", decisao === "CONFIRMAR" ? "CONFIRMADA" : "RECUSADA"),
        "PROFISSIONAL",
      );
      dependencias.decidir.mockResolvedValueOnce(reservaDecidida);

      expect(await decidirReservaAction(dados)).toEqual({ sucesso: true, dados: reservaDecidida });
      expect(dependencias.exigirPerfil).toHaveBeenCalledWith(true);
      expect(dependencias.decidir).toHaveBeenCalledWith({ dados, perfilProfissionalId: "perfil-1" });
      expect(dependencias.revalidatePath).toHaveBeenCalledWith("/painel");
      expect(dependencias.revalidatePath).toHaveBeenCalledWith("/painel/agenda");
    },
  );

  it("preserva a exigência de motivo para recusar", async () => {
    expect(await decidirReservaAction({
      reservaId: "cm0reserva0000000000000001",
      decisao: "RECUSAR",
      motivo: "   ",
    })).toMatchObject({ sucesso: false, erro: { codigo: "DADOS_INVALIDOS" } });
    expect(dependencias.decidir).not.toHaveBeenCalled();
    expect(dependencias.revalidatePath).not.toHaveBeenCalled();
  });

  it("retorna conflito quando outra ação já mudou a reserva", async () => {
    dependencias.decidir.mockRejectedValueOnce(
      new ErroAplicacao("CONFLITO", "A reserva já foi atualizada."),
    );

    expect(await decidirReservaAction({
      reservaId: "cm0reserva0000000000000001",
      decisao: "CONFIRMAR",
      motivo: null,
    })).toMatchObject({ sucesso: false, erro: { codigo: "CONFLITO" } });
    expect(dependencias.revalidatePath).not.toHaveBeenCalled();
  });
});
