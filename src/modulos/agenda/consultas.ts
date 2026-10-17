import type { Prisma } from "@/gerado/prisma/client";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import {
  gerarHorariosDisponiveis,
  type IntervaloDoDia,
} from "@/modulos/agenda";
import {
  adicionarDiasDataLocal,
  dataLocalParaUtc,
} from "@/modulos/agenda/calendario";
import type {
  HorarioDisponivelDTO,
  ReservaDTO,
} from "@/modulos/agenda/contratos";
import {
  calcularPermissoesReserva,
  dataEstaNaJanelaAgendamento,
  dataLocalDaData,
  intervaloEstaContidoEm,
  intervaloTerminaNoMesmoDia,
  intervalosSeSobrepoem,
  mascararEmail,
  mascararTelefoneWhatsapp,
  obterPartesNoFuso,
  respeitaAntecedenciaMinima,
} from "@/modulos/agenda/regras";
import { obterPerfilPublicavelPorSlug } from "@/modulos/perfis/consultas";
import { calcularCombinacaoServicos } from "@/modulos/servicos";
import {
  exigirMembroDoPerfil,
  obterCandidatosEquipe,
} from "@/modulos/equipe/consultas";

type BancoAgenda = Pick<
  Prisma.TransactionClient,
  | "bloqueioAgenda"
  | "historicoReserva"
  | "janelaAtendimento"
  | "reserva"
  | "servico"
  | "membroEquipe"
>;

export const inclusaoReservaDTO = {
  perfilProfissional: {
    select: {
      slug: true,
      nomePublico: true,
      telefoneWhatsapp: true,
      fusoHorario: true,
    },
  },
  servicos: { orderBy: { ordem: "asc" as const } },
  solicitacoesAlteracao: {
    where: { estado: "PENDENTE" as const },
    orderBy: { solicitadaEm: "desc" as const },
    take: 1,
  },
} as const;

export { dataLocalDaData } from "@/modulos/agenda/regras";
export { dataLocalParaUtc } from "@/modulos/agenda/calendario";

async function carregarServicos(
  banco: BancoAgenda,
  perfilProfissionalId: string,
  servicoIds: readonly string[],
) {
  const registros = await banco.servico.findMany({
    where: {
      id: { in: [...servicoIds] },
      perfilProfissionalId,
      ativo: true,
    },
  });
  const porId = new Map(registros.map((servico) => [servico.id, servico]));
  const ordenados = servicoIds.map((id) => porId.get(id));

  if (ordenados.some((servico) => !servico)) {
    throw new ErroAplicacao(
      "NAO_ENCONTRADO",
      "Um ou mais serviços não estão disponíveis.",
    );
  }

  return ordenados.filter((servico) => servico !== undefined);
}

export async function expirarReservasConflitantes(
  banco: BancoAgenda,
  perfilProfissionalId: string,
  inicio: Date,
  fim: Date,
  agora = new Date(),
) {
  const expiradas = await banco.reserva.updateManyAndReturn({
    where: {
      perfilProfissionalId,
      estado: "AGUARDANDO_PAGAMENTO",
      expiraEm: { lte: agora },
      inicio: { lt: fim },
      fim: { gt: inicio },
    },
    data: { estado: "EXPIRADA" },
    select: { id: true },
  });

  if (expiradas.length > 0) {
    await banco.historicoReserva.createMany({
      data: expiradas.map(({ id }) => ({
        reservaId: id,
        estadoAnterior: "AGUARDANDO_PAGAMENTO" as const,
        estadoNovo: "EXPIRADA" as const,
        ator: "SISTEMA" as const,
        motivo: "Prazo para informar o pagamento encerrado.",
      })),
    });
  }

  return expiradas.map(({ id }) => id);
}

export async function validarIntervaloDisponivel(
  banco: BancoAgenda,
  perfil: {
    id: string;
    fusoHorario: string;
    antecedenciaMinimaMinutos: number;
    janelaAgendamentoDias: number;
  },
  inicio: Date,
  fim: Date,
  reservaIgnoradaId: string | null = null,
  membroEquipeId: string | null = null,
) {
  const agora = new Date();
  if (
    !respeitaAntecedenciaMinima(agora, inicio, perfil.antecedenciaMinimaMinutos)
  ) {
    throw new ErroAplicacao(
      "CONFLITO",
      "O horário não respeita a antecedência mínima.",
    );
  }

  const dataLocal = dataLocalDaData(inicio, perfil.fusoHorario);
  const hojeLocal = dataLocalDaData(agora, perfil.fusoHorario);
  if (
    !dataEstaNaJanelaAgendamento(
      hojeLocal,
      dataLocal,
      perfil.janelaAgendamentoDias,
    )
  ) {
    throw new ErroAplicacao(
      "CONFLITO",
      "O horário está fora da janela da agenda.",
    );
  }

  const partesInicio = obterPartesNoFuso(inicio, perfil.fusoHorario);
  const inicioMinutos = partesInicio.hora * 60 + partesInicio.minuto;
  if (
    inicio.getUTCSeconds() !== 0 ||
    inicio.getUTCMilliseconds() !== 0 ||
    inicioMinutos % 15 !== 0
  ) {
    throw new ErroAplicacao(
      "CONFLITO",
      "O horário deve começar em múltiplos de 15 minutos.",
    );
  }

  if (!intervaloTerminaNoMesmoDia(inicio, fim, perfil.fusoHorario)) {
    throw new ErroAplicacao(
      "CONFLITO",
      "O atendimento deve terminar no mesmo dia.",
    );
  }

  const diaDaSemana = new Date(`${dataLocal}T00:00:00.000Z`).getUTCDay();
  const partesFim = obterPartesNoFuso(fim, perfil.fusoHorario);
  const fimMinutos =
    dataLocalDaData(fim, perfil.fusoHorario) === dataLocal
      ? partesFim.hora * 60 + partesFim.minuto
      : 24 * 60;
  const membro = membroEquipeId
    ? await exigirMembroDoPerfil(banco, perfil.id, membroEquipeId)
    : null;
  const janelas = await banco.janelaAtendimento.findMany({
    where: {
      perfilProfissionalId: perfil.id,
      diaDaSemana,
      membroEquipeId: membro && !membro.usaGradeDoPerfil ? membro.id : null,
    },
  });
  if (
    !janelas.some((janela) =>
      intervaloEstaContidoEm({ inicioMinutos, fimMinutos }, janela),
    )
  ) {
    throw new ErroAplicacao(
      "CONFLITO",
      "O horário está fora da grade semanal.",
    );
  }

  await expirarReservasConflitantes(banco, perfil.id, inicio, fim, agora);
  const bloqueio = await banco.bloqueioAgenda.findFirst({
    where: {
      perfilProfissionalId: perfil.id,
      OR: [{ membroEquipeId: null }, { membroEquipeId }],
      inicio: { lt: fim },
      fim: { gt: inicio },
    },
  });
  const reserva = await banco.reserva.findFirst({
    where: {
      perfilProfissionalId: perfil.id,
      // Reservas antigas sem responsável ocupam o estabelecimento inteiro.
      OR: membroEquipeId
        ? [{ membroEquipeId: null }, { membroEquipeId }]
        : undefined,
      id: reservaIgnoradaId ? { not: reservaIgnoradaId } : undefined,
      inicio: { lt: fim },
      fim: { gt: inicio },
      estado: {
        in: [
          "AGUARDANDO_PAGAMENTO",
          "AGUARDANDO_CONFIRMACAO",
          "CONFIRMADA",
          "ALTERACAO_SOLICITADA",
        ],
      },
    },
  });

  if (bloqueio || reserva) {
    throw new ErroAplicacao("CONFLITO", "O horário não está mais disponível.");
  }
}

export async function calcularHorariosDisponiveis(
  perfilSlug: string,
  servicoIds: readonly string[],
  dataLocal: string,
  reservaIgnoradaId: string | null = null,
  membroEquipeId: string | null = null,
): Promise<readonly HorarioDisponivelDTO[]> {
  const prisma = await obterPrisma();
  const perfil = await obterPerfilPublicavelPorSlug(perfilSlug);
  const agora = new Date();
  const hojeLocal = dataLocalDaData(agora, perfil.fusoHorario);
  if (
    !dataEstaNaJanelaAgendamento(
      hojeLocal,
      dataLocal,
      perfil.janelaAgendamentoDias,
    )
  ) {
    return [];
  }

  const servicos = await carregarServicos(prisma, perfil.id, servicoIds);
  const resumo = calcularCombinacaoServicos(servicos);
  const candidatos =
    reservaIgnoradaId && !membroEquipeId
      ? [null]
      : await obterCandidatosEquipe(
          prisma,
          perfil.id,
          servicoIds,
          membroEquipeId,
          Boolean(reservaIgnoradaId),
        );
  const diaDaSemana = new Date(`${dataLocal}T00:00:00.000Z`).getUTCDay();
  const inicioDia = dataLocalParaUtc(dataLocal, 0, perfil.fusoHorario);
  const fimDia = dataLocalParaUtc(
    adicionarDiasDataLocal(dataLocal, 1),
    0,
    perfil.fusoHorario,
  );

  const [janelas, bloqueios, reservas] = await Promise.all([
    prisma.janelaAtendimento.findMany({
      where: { perfilProfissionalId: perfil.id, diaDaSemana },
    }),
    prisma.bloqueioAgenda.findMany({
      where: {
        perfilProfissionalId: perfil.id,
        inicio: { lt: fimDia },
        fim: { gt: inicioDia },
      },
    }),
    prisma.reserva.findMany({
      where: {
        perfilProfissionalId: perfil.id,
        id: reservaIgnoradaId ? { not: reservaIgnoradaId } : undefined,
        inicio: { lt: fimDia },
        fim: { gt: inicioDia },
        OR: [
          {
            estado: "AGUARDANDO_PAGAMENTO",
            OR: [{ expiraEm: null }, { expiraEm: { gt: agora } }],
          },
          {
            estado: {
              in: [
                "AGUARDANDO_CONFIRMACAO",
                "CONFIRMADA",
                "ALTERACAO_SOLICITADA",
              ],
            },
          },
        ],
      },
    }),
  ]);
  const horariosPorInicio = new Map<string, HorarioDisponivelDTO>();
  for (const membro of candidatos) {
    const escopoGrade = membro && !membro.usaGradeDoPerfil ? membro.id : null;
    const ocupacoes = [...bloqueios, ...reservas].filter(
      (ocupacao) =>
        !membro ||
        !ocupacao.membroEquipeId ||
        ocupacao.membroEquipeId === membro.id,
    );
    const intervalos = gerarHorariosDisponiveis({
      janelas: janelas
        .filter((janela) => (janela.membroEquipeId ?? null) === escopoGrade)
        .map<IntervaloDoDia>((janela) => ({
          inicioMinutos: janela.inicioMinutos,
          fimMinutos: janela.fimMinutos,
        })),
      impedimentos: [],
      duracaoOcupacaoAgendaMinutos: resumo.duracaoOcupacaoAgendaMinutos,
      passoMinutos: 15,
    });
    for (const intervalo of intervalos) {
      const inicio = dataLocalParaUtc(
        dataLocal,
        intervalo.inicioMinutos,
        perfil.fusoHorario,
      );
      const fim = new Date(
        inicio.getTime() + resumo.duracaoOcupacaoAgendaMinutos * 60_000,
      );
      const ocupado = ocupacoes.some((ocupacao) =>
        intervalosSeSobrepoem(
          {
            inicioMinutos: inicio.getTime(),
            fimMinutos: fim.getTime(),
          },
          {
            inicioMinutos: ocupacao.inicio.getTime(),
            fimMinutos: ocupacao.fim.getTime(),
          },
        ),
      );

      if (
        !respeitaAntecedenciaMinima(
          agora,
          inicio,
          perfil.antecedenciaMinimaMinutos,
        ) ||
        !intervaloTerminaNoMesmoDia(inicio, fim, perfil.fusoHorario) ||
        ocupado
      ) {
        continue;
      }

      const horario = {
        inicio: inicio.toISOString(),
        fim: fim.toISOString(),
        duracaoAtendimentoMinutos: resumo.duracaoAtendimentoMinutos,
        duracaoOcupacaoAgendaMinutos: resumo.duracaoOcupacaoAgendaMinutos,
        precoTotalCentavos: resumo.precoTotalCentavos,
        valorAntecipadoCentavos: resumo.valorAntecipadoCentavos,
      };
      horariosPorInicio.set(horario.inicio, horario);
    }
  }
  return [...horariosPorInicio.values()].sort((a, b) =>
    a.inicio.localeCompare(b.inicio),
  );
}

type RegistroReservaDTO = Prisma.ReservaGetPayload<{
  include: typeof inclusaoReservaDTO;
}>;

export function paraReservaDTO(
  reserva: RegistroReservaDTO,
  audiencia: "CLIENTE" | "PROFISSIONAL",
): ReservaDTO {
  const estadoEfetivo =
    reserva.estado === "AGUARDANDO_PAGAMENTO" &&
    reserva.expiraEm !== null &&
    reserva.expiraEm <= new Date()
      ? "EXPIRADA"
      : reserva.estado;
  const solicitacao = reserva.solicitacoesAlteracao[0];
  const estadosAnterioresPermitidos = [
    "AGUARDANDO_PAGAMENTO",
    "AGUARDANDO_CONFIRMACAO",
    "CONFIRMADA",
  ] as const;

  if (
    solicitacao &&
    !estadosAnterioresPermitidos.includes(
      solicitacao.estadoAnterior as (typeof estadosAnterioresPermitidos)[number],
    )
  ) {
    throw new ErroAplicacao(
      "ERRO_INTERNO",
      "A solicitação possui um estado anterior inválido.",
    );
  }

  return {
    id: reserva.id,
    tokenPublico: reserva.tokenPublico,
    estado: estadoEfetivo,
    membroEquipe:
      reserva.membroEquipeId && reserva.membroEquipeNome
        ? { id: reserva.membroEquipeId, nome: reserva.membroEquipeNome }
        : null,
    profissional: {
      slug: reserva.perfilProfissional.slug,
      nomePublico: reserva.perfilProfissional.nomePublico,
      telefoneWhatsapp: reserva.perfilProfissional.telefoneWhatsapp,
      fusoHorario: reserva.perfilProfissional.fusoHorario,
    },
    cliente: {
      nome: reserva.clienteNome,
      email:
        audiencia === "CLIENTE"
          ? mascararEmail(reserva.clienteEmail)
          : reserva.clienteEmail,
      telefoneWhatsapp:
        audiencia === "CLIENTE"
          ? mascararTelefoneWhatsapp(reserva.clienteTelefoneWhatsapp)
          : reserva.clienteTelefoneWhatsapp,
    },
    servicos: reserva.servicos.map((servico) => ({
      servicoId: servico.servicoId,
      nome: servico.nome,
      duracaoMinutos: servico.duracaoMinutos,
      intervaloAposMinutos: servico.intervaloAposMinutos,
      precoCentavos: servico.precoCentavos,
      regraCobranca: servico.regraCobranca,
      valorSinalCentavos: servico.valorSinalCentavos,
    })),
    inicio: reserva.inicio.toISOString(),
    fim: reserva.fim.toISOString(),
    observacoes: reserva.observacoes,
    precoTotalCentavos: reserva.precoTotalCentavos,
    valorAntecipadoCentavos: reserva.valorAntecipadoCentavos,
    instrucoesCobrancaExterna: reserva.instrucoesCobrancaExterna,
    pagamentoInformadoEm: reserva.pagamentoInformadoEm?.toISOString() ?? null,
    pagamentoConfirmadoEm: reserva.pagamentoConfirmadoEm?.toISOString() ?? null,
    expiraEm: reserva.expiraEm?.toISOString() ?? null,
    solicitacaoAlteracao: solicitacao
      ? {
          tipo: solicitacao.tipo,
          motivo: solicitacao.motivo,
          novoInicio: solicitacao.novoInicio?.toISOString() ?? null,
          estadoAnterior: solicitacao.estadoAnterior as
            | "AGUARDANDO_PAGAMENTO"
            | "AGUARDANDO_CONFIRMACAO"
            | "CONFIRMADA",
          solicitadaEm: solicitacao.solicitadaEm.toISOString(),
        }
      : null,
    permissoes: calcularPermissoesReserva(estadoEfetivo, audiencia),
  };
}

export async function obterReservaPorToken(tokenReserva: string) {
  const prisma = await obterPrisma({tipo:"token",valor:tokenReserva});
  const reserva = await prisma.reserva.findUnique({
    where: { tokenPublico: tokenReserva },
    include: inclusaoReservaDTO,
  });

  if (!reserva) {
    throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
  }

  return reserva;
}
