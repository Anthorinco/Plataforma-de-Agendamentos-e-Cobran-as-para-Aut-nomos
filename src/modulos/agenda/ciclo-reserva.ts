import "server-only";

import { randomUUID } from "node:crypto";

import type { Prisma } from "@/gerado/prisma/client";
import type {
  AtorTransicaoReserva,
  EstadoReserva,
} from "@/gerado/prisma/enums";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import {
  inclusaoReservaDTO,
  paraReservaDTO,
  validarIntervaloDisponivel,
} from "@/modulos/agenda/consultas";
import type {
  CriarReservaInput,
  DecidirReservaInput,
  DecidirSolicitacaoAlteracaoInput,
  InformarPagamentoInput,
  RegistrarResultadoAtendimentoInput,
  ReservaDTO,
  SolicitarAlteracaoReservaInput,
} from "@/modulos/agenda/contratos";
import { obterPerfilPublicavelPorSlug } from "@/modulos/perfis/consultas";
import { assinaturaPermiteReservas } from "@/modulos/perfis/regras";
import { calcularCombinacaoServicos } from "@/modulos/servicos";

export type OrigemCicloReserva = "CLIENTE" | "PROFISSIONAL" | "SISTEMA" | "WHATSAPP";
export type AudienciaReserva = "CLIENTE" | "PROFISSIONAL";

export type CriarReservaNoCicloInput = Readonly<{
  dados: CriarReservaInput;
  clienteClerkUsuarioId: string | null;
  origem: Extract<OrigemCicloReserva, "CLIENTE" | "WHATSAPP">;
  correlacaoId?: string;
  chaveIdempotenciaOrigem?: string;
}>;

export type InformarPagamentoNoCicloInput = Readonly<{
  dados: InformarPagamentoInput;
  origem: Extract<OrigemCicloReserva, "CLIENTE" | "WHATSAPP">;
  correlacaoId?: string;
}>;

export type DecidirReservaNoCicloInput = Readonly<{
  dados: DecidirReservaInput;
  perfilProfissionalId: string;
  correlacaoId?: string;
}>;

export type SolicitarAlteracaoNoCicloInput = Readonly<{
  dados: SolicitarAlteracaoReservaInput;
  origem: Extract<OrigemCicloReserva, "CLIENTE" | "WHATSAPP">;
  correlacaoId?: string;
}>;

export type DecidirAlteracaoNoCicloInput = Readonly<{
  dados: DecidirSolicitacaoAlteracaoInput;
  perfilProfissionalId: string;
  correlacaoId?: string;
}>;

export type RegistrarResultadoNoCicloInput = Readonly<{
  dados: RegistrarResultadoAtendimentoInput;
  perfilProfissionalId: string;
  correlacaoId?: string;
}>;

type Transacao = Prisma.TransactionClient;

function correlacao(valor?: string): string {
  return valor ?? randomUUID();
}

async function registrarHistorico(
  transacao: Transacao,
  dados: Readonly<{
    reservaId: string;
    estadoAnterior: EstadoReserva | null;
    estadoNovo: EstadoReserva;
    ator: AtorTransicaoReserva;
    motivo?: string | null;
    correlacaoId: string;
  }>,
) {
  await transacao.historicoReserva.create({
    data: {
      reservaId: dados.reservaId,
      estadoAnterior: dados.estadoAnterior,
      estadoNovo: dados.estadoNovo,
      ator: dados.ator,
      motivo: dados.motivo ?? null,
      correlacaoId: dados.correlacaoId,
    },
  });
}

async function cancelarLembretesPendentes(
  transacao: Transacao,
  reservaId: string,
) {
  const notificacoes = await transacao.notificacaoReserva.findMany({
    where: { reservaId, estado: "AGENDADA" },
    select: { id: true },
  });
  if (notificacoes.length === 0) return;

  const ids = notificacoes.map(({ id }) => id);
  await transacao.notificacaoReserva.updateMany({
    where: { id: { in: ids }, estado: "AGENDADA" },
    data: { estado: "CANCELADA" },
  });
  await transacao.entregaNotificacao.updateMany({
    where: {
      notificacaoReservaId: { in: ids },
      estado: { in: ["PENDENTE", "PROCESSANDO", "FALHOU"] },
    },
    data: { estado: "CANCELADA", bloqueadoAte: null },
  });
}

async function agendarLembretes(
  transacao: Transacao,
  reservaId: string,
  inicio: Date,
  agora: Date,
) {
  const chaveIdempotencia = `lembrete-24h:${reservaId}:${inicio.toISOString()}`;
  const desejada = new Date(inicio.getTime() - 24 * 60 * 60_000);
  const agendadaPara = desejada > agora ? desejada : agora;

  const antigas = await transacao.notificacaoReserva.findMany({
    where: {
      reservaId,
      tipo: "LEMBRETE_24_HORAS",
      estado: "AGENDADA",
      chaveIdempotencia: { not: chaveIdempotencia },
    },
    select: { id: true },
  });
  const idsAntigos = antigas.map(({ id }) => id);
  await transacao.notificacaoReserva.updateMany({
    where: { id: { in: idsAntigos } },
    data: { estado: "CANCELADA" },
  });
  await transacao.entregaNotificacao.updateMany({
    where: {
      notificacaoReservaId: { in: idsAntigos },
      estado: { in: ["PENDENTE", "PROCESSANDO", "FALHOU"] },
    },
    data: { estado: "CANCELADA", bloqueadoAte: null },
  });

  const notificacao = await transacao.notificacaoReserva.upsert({
    where: { chaveIdempotencia },
    update: { estado: "AGENDADA", agendadaPara },
    create: {
      chaveIdempotencia,
      reservaId,
      tipo: "LEMBRETE_24_HORAS",
      estado: "AGENDADA",
      agendadaPara,
    },
  });

  await transacao.entregaNotificacao.createMany({
    data: ["EMAIL", "WHATSAPP"].map((canal) => ({
      notificacaoReservaId: notificacao.id,
      canal: canal as "EMAIL" | "WHATSAPP",
      proximaTentativaEm: agendadaPara,
    })),
    skipDuplicates: true,
  });
}

async function expirarReservaPorToken(
  transacao: Transacao,
  tokenReserva: string,
  agora: Date,
  correlacaoId: string,
) {
  const expiradas = await transacao.reserva.updateManyAndReturn({
    where: {
      tokenPublico: tokenReserva,
      estado: "AGUARDANDO_PAGAMENTO",
      expiraEm: { lte: agora },
    },
    data: { estado: "EXPIRADA" },
    select: { id: true },
  });

  for (const reserva of expiradas) {
    await registrarHistorico(transacao, {
      reservaId: reserva.id,
      estadoAnterior: "AGUARDANDO_PAGAMENTO",
      estadoNovo: "EXPIRADA",
      ator: "SISTEMA",
      motivo: "Prazo para informar o pagamento encerrado.",
      correlacaoId,
    });
    await cancelarLembretesPendentes(transacao, reserva.id);
  }
}

async function obterPorToken(
  tokenReserva: string,
  audiencia: AudienciaReserva,
): Promise<ReservaDTO> {
  const prisma = obterPrisma();
  const agora = new Date();
  const idCorrelacao = correlacao();

  return prisma.$transaction(async (transacao) => {
    await expirarReservaPorToken(
      transacao,
      tokenReserva,
      agora,
      idCorrelacao,
    );
    const reserva = await transacao.reserva.findUnique({
      where: { tokenPublico: tokenReserva },
      include: inclusaoReservaDTO,
    });
    if (!reserva) {
      throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
    }
    return paraReservaDTO(reserva, audiencia);
  });
}

async function criar({
  dados,
  clienteClerkUsuarioId,
  origem,
  correlacaoId,
  chaveIdempotenciaOrigem,
}: CriarReservaNoCicloInput): Promise<ReservaDTO> {
  const perfilPublico = await obterPerfilPublicavelPorSlug(dados.perfilSlug);
  const prisma = obterPrisma();
  const agora = new Date();
  const idCorrelacao = correlacao(correlacaoId);

  const reserva = await prisma.$transaction(
    async (transacao) => {
      if (chaveIdempotenciaOrigem) {
        const existente = await transacao.reserva.findUnique({
          where: { chaveIdempotenciaOrigem },
          include: inclusaoReservaDTO,
        });
        if (existente) return existente;
      }

      const perfil = await transacao.perfilProfissional.findUnique({
        where: { id: perfilPublico.id },
        include: { assinatura: true },
      });
      if (!perfil || !assinaturaPermiteReservas(perfil.assinatura, agora)) {
        throw new ErroAplicacao(
          "ASSINATURA_INATIVA",
          "O profissional não está recebendo novas reservas.",
        );
      }

      const servicos = await transacao.servico.findMany({
        where: {
          id: { in: [...dados.servicoIds] },
          perfilProfissionalId: perfil.id,
          ativo: true,
        },
      });
      const porId = new Map(servicos.map((servico) => [servico.id, servico]));
      const selecionados = dados.servicoIds.map((id) => porId.get(id));
      if (selecionados.some((servico) => !servico)) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "Um serviço não está disponível.");
      }
      const servicosValidos = selecionados.filter(
        (servico) => servico !== undefined,
      );
      const resumo = calcularCombinacaoServicos(servicosValidos);
      const inicio = new Date(dados.inicio);
      const fim = new Date(
        inicio.getTime() + resumo.duracaoOcupacaoAgendaMinutos * 60_000,
      );

      await validarIntervaloDisponivel(transacao, perfil, inicio, fim);

      const exigeAntecipacao = resumo.valorAntecipadoCentavos > 0;
      const estadoInicial = exigeAntecipacao
        ? "AGUARDANDO_PAGAMENTO"
        : "AGUARDANDO_CONFIRMACAO";
      const criada = await transacao.reserva.create({
        data: {
          perfilProfissionalId: perfil.id,
          chaveIdempotenciaOrigem,
          clienteClerkUsuarioId,
          clienteNome: dados.cliente.nome,
          clienteEmail: dados.cliente.email,
          clienteTelefoneWhatsapp: dados.cliente.telefoneWhatsapp,
          estado: estadoInicial,
          inicio,
          fim,
          observacoes: dados.observacoes,
          precoTotalCentavos: resumo.precoTotalCentavos,
          valorAntecipadoCentavos: resumo.valorAntecipadoCentavos,
          instrucoesCobrancaExterna: exigeAntecipacao
            ? perfil.instrucoesCobrancaExterna
            : null,
          expiraEm: exigeAntecipacao
            ? new Date(agora.getTime() + 30 * 60_000)
            : null,
          servicos: {
            create: servicosValidos.map((servico, ordem) => ({
              servicoId: servico.id,
              nome: servico.nome,
              duracaoMinutos: servico.duracaoMinutos,
              intervaloAposMinutos: servico.intervaloAposMinutos,
              precoCentavos: servico.precoCentavos,
              regraCobranca: servico.regraCobranca,
              valorSinalCentavos: servico.valorSinalCentavos,
              tipoLocal: servico.tipoLocal,
              ordem,
            })),
          },
          historico: {
            create: {
              estadoAnterior: null,
              estadoNovo: estadoInicial,
              ator: origem,
              motivo: "Reserva criada.",
              correlacaoId: idCorrelacao,
            },
          },
        },
      });

      return transacao.reserva.findUniqueOrThrow({
        where: { id: criada.id },
        include: inclusaoReservaDTO,
      });
    },
    { isolationLevel: "Serializable" },
  );

  return paraReservaDTO(reserva, "CLIENTE");
}

async function informarPagamento({
  dados,
  origem,
  correlacaoId,
}: InformarPagamentoNoCicloInput): Promise<ReservaDTO> {
  const prisma = obterPrisma();
  const agora = new Date();
  const idCorrelacao = correlacao(correlacaoId);

  if (correlacaoId) {
    const jaProcessada = await prisma.historicoReserva.findFirst({
      where: {
        correlacaoId,
        reserva: { tokenPublico: dados.tokenReserva },
      },
      include: {
        reserva: { include: inclusaoReservaDTO },
      },
    });
    if (jaProcessada) {
      return paraReservaDTO(jaProcessada.reserva, "CLIENTE");
    }
  }

  await prisma.$transaction((transacao) =>
    expirarReservaPorToken(
      transacao,
      dados.tokenReserva,
      agora,
      idCorrelacao,
    ),
  );

  const reserva = await prisma.$transaction(
    async (transacao) => {
      const atual = await transacao.reserva.findUnique({
        where: { tokenPublico: dados.tokenReserva },
        select: { id: true, estado: true },
      });
      if (!atual) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
      }

      const atualizadas = await transacao.reserva.updateMany({
        where: {
          id: atual.id,
          estado: "AGUARDANDO_PAGAMENTO",
          expiraEm: { gt: agora },
        },
        data: {
          estado: "AGUARDANDO_CONFIRMACAO",
          pagamentoInformadoEm: agora,
          expiraEm: null,
        },
      });
      if (atualizadas.count !== 1) {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "A reserva não aguarda pagamento ou o prazo terminou.",
        );
      }

      await registrarHistorico(transacao, {
        reservaId: atual.id,
        estadoAnterior: "AGUARDANDO_PAGAMENTO",
        estadoNovo: "AGUARDANDO_CONFIRMACAO",
        ator: origem,
        motivo: "Cliente informou o pagamento externo.",
        correlacaoId: idCorrelacao,
      });
      return transacao.reserva.findUniqueOrThrow({
        where: { id: atual.id },
        include: inclusaoReservaDTO,
      });
    },
    { isolationLevel: "Serializable" },
  );

  return paraReservaDTO(reserva, "CLIENTE");
}

async function decidir({
  dados,
  perfilProfissionalId,
  correlacaoId,
}: DecidirReservaNoCicloInput): Promise<ReservaDTO> {
  const prisma = obterPrisma();
  const agora = new Date();
  const idCorrelacao = correlacao(correlacaoId);

  const reserva = await prisma.$transaction(
    async (transacao) => {
      const atual = await transacao.reserva.findFirst({
        where: { id: dados.reservaId, perfilProfissionalId },
      });
      if (!atual) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
      }
      const estadoNovo = dados.decisao === "CONFIRMAR" ? "CONFIRMADA" : "RECUSADA";
      const alteradas = await transacao.reserva.updateMany({
        where: {
          id: atual.id,
          perfilProfissionalId,
          estado: "AGUARDANDO_CONFIRMACAO",
        },
        data: {
          estado: estadoNovo,
          motivoRecusa: dados.decisao === "RECUSAR" ? dados.motivo : null,
          pagamentoConfirmadoEm:
            dados.decisao === "CONFIRMAR" && atual.valorAntecipadoCentavos > 0
              ? agora
              : null,
        },
      });
      if (alteradas.count !== 1) {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "Essa decisão não é permitida no estado atual.",
        );
      }

      await registrarHistorico(transacao, {
        reservaId: atual.id,
        estadoAnterior: "AGUARDANDO_CONFIRMACAO",
        estadoNovo,
        ator: "PROFISSIONAL",
        motivo: dados.motivo,
        correlacaoId: idCorrelacao,
      });
      if (estadoNovo === "CONFIRMADA") {
        await agendarLembretes(transacao, atual.id, atual.inicio, agora);
      } else {
        await cancelarLembretesPendentes(transacao, atual.id);
      }

      return transacao.reserva.findUniqueOrThrow({
        where: { id: atual.id },
        include: inclusaoReservaDTO,
      });
    },
    { isolationLevel: "Serializable" },
  );

  return paraReservaDTO(reserva, "PROFISSIONAL");
}

async function solicitarAlteracao({
  dados,
  origem,
  correlacaoId,
}: SolicitarAlteracaoNoCicloInput): Promise<ReservaDTO> {
  const prisma = obterPrisma();
  const agora = new Date();
  const idCorrelacao = correlacao(correlacaoId);

  await prisma.$transaction((transacao) =>
    expirarReservaPorToken(
      transacao,
      dados.tokenReserva,
      agora,
      idCorrelacao,
    ),
  );

  const reserva = await prisma.$transaction(
    async (transacao) => {
      const atual = await transacao.reserva.findUnique({
        where: { tokenPublico: dados.tokenReserva },
        include: { perfilProfissional: true },
      });
      if (!atual) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
      }
      const permitidos = [
        "AGUARDANDO_PAGAMENTO",
        "AGUARDANDO_CONFIRMACAO",
        "CONFIRMADA",
      ] as const;
      if (!permitidos.includes(atual.estado as (typeof permitidos)[number])) {
        throw new ErroAplicacao("ESTADO_INVALIDO", "A reserva não aceita alterações.");
      }
      if (dados.tipo === "REMARCACAO" && atual.estado !== "CONFIRMADA") {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "Somente reservas confirmadas podem ser remarcadas.",
        );
      }
      if (dados.novoInicio) {
        const novoInicio = new Date(dados.novoInicio);
        const novoFim = new Date(
          novoInicio.getTime() + (atual.fim.getTime() - atual.inicio.getTime()),
        );
        await validarIntervaloDisponivel(
          transacao,
          atual.perfilProfissional,
          novoInicio,
          novoFim,
          atual.id,
        );
      }

      const alteradas = await transacao.reserva.updateMany({
        where: { id: atual.id, estado: atual.estado },
        data: { estado: "ALTERACAO_SOLICITADA" },
      });
      if (alteradas.count !== 1) {
        throw new ErroAplicacao(
          "CONFLITO",
          "A reserva mudou durante a solicitação. Tente novamente.",
        );
      }
      await transacao.solicitacaoAlteracaoReserva.create({
        data: {
          reservaId: atual.id,
          tipo: dados.tipo,
          motivo: dados.motivo,
          novoInicio: dados.novoInicio ? new Date(dados.novoInicio) : null,
          estadoAnterior: atual.estado,
        },
      });
      await registrarHistorico(transacao, {
        reservaId: atual.id,
        estadoAnterior: atual.estado,
        estadoNovo: "ALTERACAO_SOLICITADA",
        ator: origem,
        motivo: dados.motivo,
        correlacaoId: idCorrelacao,
      });

      return transacao.reserva.findUniqueOrThrow({
        where: { id: atual.id },
        include: inclusaoReservaDTO,
      });
    },
    { isolationLevel: "Serializable" },
  );

  return paraReservaDTO(reserva, "CLIENTE");
}

async function decidirAlteracao({
  dados,
  perfilProfissionalId,
  correlacaoId,
}: DecidirAlteracaoNoCicloInput): Promise<ReservaDTO> {
  const prisma = obterPrisma();
  const agora = new Date();
  const idCorrelacao = correlacao(correlacaoId);

  const reserva = await prisma.$transaction(
    async (transacao) => {
      const atual = await transacao.reserva.findFirst({
        where: { id: dados.reservaId, perfilProfissionalId },
        include: {
          perfilProfissional: true,
          solicitacoesAlteracao: {
            where: { estado: "PENDENTE" },
            orderBy: { solicitadaEm: "desc" },
            take: 1,
          },
        },
      });
      const solicitacao = atual?.solicitacoesAlteracao[0];
      if (!atual || atual.estado !== "ALTERACAO_SOLICITADA" || !solicitacao) {
        throw new ErroAplicacao("ESTADO_INVALIDO", "Não há alteração pendente.");
      }

      let estadoNovo = solicitacao.estadoAnterior;
      let novoInicio: Date | undefined;
      let novoFim: Date | undefined;
      if (dados.decisao === "APROVAR") {
        if (solicitacao.tipo === "CANCELAMENTO") {
          estadoNovo = "CANCELADA";
        } else {
          if (!solicitacao.novoInicio) {
            throw new ErroAplicacao("ERRO_INTERNO", "A remarcação não possui horário.");
          }
          novoInicio = solicitacao.novoInicio;
          novoFim = new Date(
            novoInicio.getTime() + (atual.fim.getTime() - atual.inicio.getTime()),
          );
          await validarIntervaloDisponivel(
            transacao,
            atual.perfilProfissional,
            novoInicio,
            novoFim,
            atual.id,
          );
          estadoNovo = "CONFIRMADA";
        }
      }

      const solicitacoesAlteradas =
        await transacao.solicitacaoAlteracaoReserva.updateMany({
          where: { id: solicitacao.id, estado: "PENDENTE" },
          data: {
            estado: dados.decisao === "APROVAR" ? "APROVADA" : "RECUSADA",
            motivoDecisao: dados.motivo,
            decididaEm: agora,
          },
        });
      const reservasAlteradas = await transacao.reserva.updateMany({
        where: {
          id: atual.id,
          perfilProfissionalId,
          estado: "ALTERACAO_SOLICITADA",
        },
        data: { estado: estadoNovo, inicio: novoInicio, fim: novoFim },
      });
      if (solicitacoesAlteradas.count !== 1 || reservasAlteradas.count !== 1) {
        throw new ErroAplicacao(
          "CONFLITO",
          "A solicitação mudou durante a decisão. Tente novamente.",
        );
      }

      await registrarHistorico(transacao, {
        reservaId: atual.id,
        estadoAnterior: "ALTERACAO_SOLICITADA",
        estadoNovo,
        ator: "PROFISSIONAL",
        motivo: dados.motivo,
        correlacaoId: idCorrelacao,
      });
      if (estadoNovo === "CANCELADA") {
        await cancelarLembretesPendentes(transacao, atual.id);
      } else if (estadoNovo === "CONFIRMADA" && novoInicio) {
        await cancelarLembretesPendentes(transacao, atual.id);
        await agendarLembretes(transacao, atual.id, novoInicio, agora);
      }

      return transacao.reserva.findUniqueOrThrow({
        where: { id: atual.id },
        include: inclusaoReservaDTO,
      });
    },
    { isolationLevel: "Serializable" },
  );

  return paraReservaDTO(reserva, "PROFISSIONAL");
}

async function registrarResultado({
  dados,
  perfilProfissionalId,
  correlacaoId,
}: RegistrarResultadoNoCicloInput): Promise<ReservaDTO> {
  const prisma = obterPrisma();
  const agora = new Date();
  const idCorrelacao = correlacao(correlacaoId);

  const reserva = await prisma.$transaction(
    async (transacao) => {
      const atual = await transacao.reserva.findFirst({
        where: { id: dados.reservaId, perfilProfissionalId },
      });
      if (!atual) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
      }
      const alteradas = await transacao.reserva.updateMany({
        where: {
          id: atual.id,
          perfilProfissionalId,
          estado: "CONFIRMADA",
          inicio: { lte: agora },
        },
        data: {
          estado: dados.resultado,
          pagamentoPresencialConfirmado: dados.pagamentoPresencialConfirmado,
        },
      });
      if (alteradas.count !== 1) {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "O resultado só pode ser registrado após o início do atendimento.",
        );
      }

      await registrarHistorico(transacao, {
        reservaId: atual.id,
        estadoAnterior: "CONFIRMADA",
        estadoNovo: dados.resultado,
        ator: "PROFISSIONAL",
        motivo: "Resultado do atendimento registrado.",
        correlacaoId: idCorrelacao,
      });
      await cancelarLembretesPendentes(transacao, atual.id);

      return transacao.reserva.findUniqueOrThrow({
        where: { id: atual.id },
        include: inclusaoReservaDTO,
      });
    },
    { isolationLevel: "Serializable" },
  );

  return paraReservaDTO(reserva, "PROFISSIONAL");
}

export const cicloReserva = Object.freeze({
  criar,
  decidir,
  decidirAlteracao,
  informarPagamento,
  obterPorToken,
  registrarResultado,
  solicitarAlteracao,
});
