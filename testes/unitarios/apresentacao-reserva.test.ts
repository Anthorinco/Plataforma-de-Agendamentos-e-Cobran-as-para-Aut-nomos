import { describe, expect, it } from "vitest";

import {
  obterApresentacaoReserva,
  type PublicoReserva,
} from "@/modulos/agenda/apresentacao-reserva";
import type {
  EstadoReserva,
  PermissoesReservaDTO,
  ReservaDTO,
} from "@/modulos/agenda/contratos";

const permissoesVazias: PermissoesReservaDTO = {
  podeInformarPagamento: false,
  podeConfirmar: false,
  podeRecusar: false,
  podeSolicitarCancelamento: false,
  podeSolicitarRemarcacao: false,
  podeDecidirAlteracao: false,
  podeConcluir: false,
  podeRegistrarFalta: false,
  podeAvaliar: false,
};

function criarReserva(
  estado: EstadoReserva,
  permissoes: Partial<PermissoesReservaDTO> = {},
): ReservaDTO {
  return {
    id: "reserva-1",
    tokenPublico: "token-publico",
    estado,
    profissional: {
      slug: "barbearia-do-joao",
      nomePublico: "Barbearia do João",
      telefoneWhatsapp: "82999999999",
      fusoHorario: "America/Maceio",
    },
    cliente: {
      nome: "Ana",
      email: "ana@example.com",
      telefoneWhatsapp: "82988888888",
    },
    servicos: [],
    inicio: "2026-08-21T13:00:00.000Z",
    fim: "2026-08-21T14:00:00.000Z",
    observacoes: null,
    precoTotalCentavos: 5_000,
    valorAntecipadoCentavos: 1_000,
    instrucoesCobrancaExterna: "Pix: 82999999999",
    pagamentoInformadoEm: null,
    pagamentoConfirmadoEm: null,
    expiraEm: "2026-08-21T12:30:00.000Z",
    solicitacaoAlteracao: null,
    permissoes: { ...permissoesVazias, ...permissoes },
  };
}

function comandosVisiveis(
  estado: EstadoReserva,
  publico: PublicoReserva,
): readonly string[] {
  const apresentacao = obterApresentacaoReserva({
    reserva: criarReserva(estado),
    publico,
    agora: new Date("2026-08-21T14:00:00.000Z"),
    somenteLeitura: false,
  });

  return Object.entries(apresentacao.comandos)
    .filter(([, comando]) => comando.visivel)
    .map(([nome]) => nome);
}

describe("apresentação e comandos da reserva", () => {
  it.each<[EstadoReserva, readonly string[]]>([
    ["AGUARDANDO_PAGAMENTO", ["ABRIR_WHATSAPP"]],
    ["AGUARDANDO_CONFIRMACAO", ["ABRIR_WHATSAPP"]],
    ["CONFIRMADA", ["ABRIR_WHATSAPP"]],
    ["ALTERACAO_SOLICITADA", ["ABRIR_WHATSAPP"]],
    ["RECUSADA", []],
    ["CANCELADA", []],
    ["EXPIRADA", []],
    ["CONCLUIDA", []],
    ["NAO_COMPARECEU", []],
  ])("não oferece comandos indevidos ao profissional em %s", (estado, esperados) => {
    expect(comandosVisiveis(estado, "PROFISSIONAL")).toEqual(esperados);
  });

  it.each<[EstadoReserva, boolean]>([
    ["AGUARDANDO_PAGAMENTO", false],
    ["AGUARDANDO_CONFIRMACAO", true],
    ["CONFIRMADA", true],
    ["ALTERACAO_SOLICITADA", true],
    ["RECUSADA", false],
    ["CANCELADA", false],
    ["EXPIRADA", false],
    ["CONCLUIDA", false],
    ["NAO_COMPARECEU", true],
  ])("representa corretamente o WhatsApp do cliente em %s", (estado, visivel) => {
    expect(comandosVisiveis(estado, "CLIENTE").includes("ABRIR_WHATSAPP")).toBe(
      visivel,
    );
  });

  it("mantém concluir e registrar falta visíveis, mas bloqueados antes do início", () => {
    const apresentacao = obterApresentacaoReserva({
      reserva: criarReserva("CONFIRMADA", {
        podeConcluir: true,
        podeRegistrarFalta: true,
      }),
      publico: "PROFISSIONAL",
      agora: new Date("2026-08-21T12:59:59.000Z"),
      somenteLeitura: false,
    });

    expect(apresentacao.comandos.CONCLUIR).toMatchObject({
      visivel: true,
      desabilitado: true,
      motivo: "Disponível após o início do atendimento.",
    });
    expect(apresentacao.comandos.REGISTRAR_FALTA).toMatchObject({
      visivel: true,
      desabilitado: true,
      motivo: "Disponível após o início do atendimento.",
    });
  });

  it("libera os resultados no início e bloqueia mutações em somente leitura", () => {
    const reserva = criarReserva("CONFIRMADA", {
      podeConcluir: true,
      podeRegistrarFalta: true,
    });
    const ativa = obterApresentacaoReserva({
      reserva,
      publico: "PROFISSIONAL",
      agora: new Date(reserva.inicio),
      somenteLeitura: false,
    });
    const somenteLeitura = obterApresentacaoReserva({
      reserva,
      publico: "PROFISSIONAL",
      agora: new Date(reserva.inicio),
      somenteLeitura: true,
    });

    expect(ativa.comandos.CONCLUIR.desabilitado).toBe(false);
    expect(ativa.comandos.REGISTRAR_FALTA.desabilitado).toBe(false);
    expect(somenteLeitura.comandos.CONCLUIR.motivo).toBe(
      "A assinatura está em modo somente leitura.",
    );
  });

  it("bloqueia o aviso de pagamento quando o prazo do DTO já terminou", () => {
    const apresentacao = obterApresentacaoReserva({
      reserva: criarReserva("AGUARDANDO_PAGAMENTO", {
        podeInformarPagamento: true,
      }),
      publico: "CLIENTE",
      agora: new Date("2026-08-21T12:30:00.000Z"),
      somenteLeitura: false,
    });

    expect(apresentacao.comandos.INFORMAR_PAGAMENTO).toMatchObject({
      visivel: true,
      desabilitado: true,
      motivo: "O prazo terminou. Atualizando a reserva…",
    });
  });
});
