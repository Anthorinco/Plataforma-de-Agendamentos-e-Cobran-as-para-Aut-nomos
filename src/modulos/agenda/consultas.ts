import type { Prisma } from "@/gerado/prisma/client";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import {
  gerarHorariosDisponiveis,
  type IntervaloDoDia,
} from "@/modulos/agenda";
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

type BancoAgenda = Pick<
  Prisma.TransactionClient,
  "bloqueioAgenda" | "janelaAtendimento" | "reserva" | "servico"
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

export function dataLocalParaUtc(
  dataLocal: string,
  minutos: number,
  fusoHorario: string,
): Date {
  const [ano, mes, dia] = dataLocal.split("-").map(Number);
  const hora = Math.floor(minutos / 60);
  const minuto = minutos % 60;
  const desejadoComoUtc = Date.UTC(ano, mes - 1, dia, hora, minuto);
  let estimativa = desejadoComoUtc;

  for (let tentativa = 0; tentativa < 3; tentativa += 1) {
    const local = obterPartesNoFuso(new Date(estimativa), fusoHorario);
    const observadoComoUtc = Date.UTC(
      local.ano,
      local.mes - 1,
      local.dia,
      local.hora,
      local.minuto,
    );
    estimativa += desejadoComoUtc - observadoComoUtc;
  }

  return new Date(estimativa);
}

function adicionarDias(dataLocal: string, dias: number): string {
  const data = new Date(`${dataLocal}T00:00:00.000Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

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

export async function expirarReservasPendentes(
  banco: BancoAgenda,
  agora = new Date(),
) {
  await banco.reserva.updateMany({
    where: {
      estado: "AGUARDANDO_PAGAMENTO",
      expiraEm: { lte: agora },
    },
    data: { estado: "EXPIRADA" },
  });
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
) {
  const agora = new Date();
  if (
    !respeitaAntecedenciaMinima(
      agora,
      inicio,
      perfil.antecedenciaMinimaMinutos,
    )
  ) {
    throw new ErroAplicacao("CONFLITO", "O horário não respeita a antecedência mínima.");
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
    throw new ErroAplicacao("CONFLITO", "O horário está fora da janela da agenda.");
  }

  const partesInicio = obterPartesNoFuso(inicio, perfil.fusoHorario);
  if (!intervaloTerminaNoMesmoDia(inicio, fim, perfil.fusoHorario)) {
    throw new ErroAplicacao("CONFLITO", "O atendimento deve terminar no mesmo dia.");
  }

  const diaDaSemana = new Date(`${dataLocal}T00:00:00.000Z`).getUTCDay();
  const inicioMinutos = partesInicio.hora * 60 + partesInicio.minuto;
  const partesFim = obterPartesNoFuso(fim, perfil.fusoHorario);
  const fimMinutos =
    dataLocalDaData(fim, perfil.fusoHorario) === dataLocal
      ? partesFim.hora * 60 + partesFim.minuto
      : 24 * 60;
  const janelas = await banco.janelaAtendimento.findMany({
    where: { perfilProfissionalId: perfil.id, diaDaSemana },
  });
  if (
    !janelas.some((janela) =>
      intervaloEstaContidoEm(
        { inicioMinutos, fimMinutos },
        janela,
      ),
    )
  ) {
    throw new ErroAplicacao("CONFLITO", "O horário está fora da grade semanal.");
  }

  await expirarReservasPendentes(banco, agora);
  const [bloqueio, reserva] = await Promise.all([
    banco.bloqueioAgenda.findFirst({
      where: {
        perfilProfissionalId: perfil.id,
        inicio: { lt: fim },
        fim: { gt: inicio },
      },
    }),
    banco.reserva.findFirst({
      where: {
        perfilProfissionalId: perfil.id,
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
    }),
  ]);

  if (bloqueio || reserva) {
    throw new ErroAplicacao("CONFLITO", "O horário não está mais disponível.");
  }
}

export async function calcularHorariosDisponiveis(
  perfilSlug: string,
  servicoIds: readonly string[],
  dataLocal: string,
  reservaIgnoradaId: string | null = null,
): Promise<readonly HorarioDisponivelDTO[]> {
  const prisma = obterPrisma();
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
  const diaDaSemana = new Date(`${dataLocal}T00:00:00.000Z`).getUTCDay();
  const inicioDia = dataLocalParaUtc(dataLocal, 0, perfil.fusoHorario);
  const fimDia = dataLocalParaUtc(
    adicionarDias(dataLocal, 1),
    0,
    perfil.fusoHorario,
  );

  await expirarReservasPendentes(prisma, agora);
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
        estado: {
          in: [
            "AGUARDANDO_PAGAMENTO",
            "AGUARDANDO_CONFIRMACAO",
            "CONFIRMADA",
            "ALTERACAO_SOLICITADA",
          ],
        },
      },
    }),
  ]);
  const ocupacoes = [...bloqueios, ...reservas];
  const intervalos = gerarHorariosDisponiveis({
    janelas: janelas.map<IntervaloDoDia>((janela) => ({
      inicioMinutos: janela.inicioMinutos,
      fimMinutos: janela.fimMinutos,
    })),
    impedimentos: [],
    duracaoTotalMinutos: resumo.duracaoTotalMinutos,
    passoMinutos: 15,
  });
  return intervalos.flatMap((intervalo) => {
    const inicio = dataLocalParaUtc(
      dataLocal,
      intervalo.inicioMinutos,
      perfil.fusoHorario,
    );
    const fim = new Date(inicio.getTime() + resumo.duracaoTotalMinutos * 60_000);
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
      return [];
    }

    return [{
      inicio: inicio.toISOString(),
      fim: fim.toISOString(),
      duracaoTotalMinutos: resumo.duracaoTotalMinutos,
      precoTotalCentavos: resumo.precoTotalCentavos,
      valorAntecipadoCentavos: resumo.valorAntecipadoCentavos,
    }];
  });
}

type RegistroReservaDTO = Prisma.ReservaGetPayload<{
  include: typeof inclusaoReservaDTO;
}>;

export function paraReservaDTO(
  reserva: RegistroReservaDTO,
  audiencia: "CLIENTE" | "PROFISSIONAL",
): ReservaDTO {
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
    throw new ErroAplicacao("ERRO_INTERNO", "A solicitação possui um estado anterior inválido.");
  }

  return {
    id: reserva.id,
    tokenPublico: reserva.tokenPublico,
    estado: reserva.estado,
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
    pagamentoConfirmadoEm:
      reserva.pagamentoConfirmadoEm?.toISOString() ?? null,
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
    permissoes: calcularPermissoesReserva(reserva.estado, audiencia),
  };
}

export async function obterReservaPorToken(tokenReserva: string) {
  const prisma = obterPrisma();
  await expirarReservasPendentes(prisma);
  const reserva = await prisma.reserva.findUnique({
    where: { tokenPublico: tokenReserva },
    include: inclusaoReservaDTO,
  });

  if (!reserva) {
    throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
  }

  return reserva;
}
