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
import { calcularPermissoesReserva } from "@/modulos/agenda/regras";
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

function partesNoFuso(data: Date, fusoHorario: string) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: fusoHorario,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value);

  return {
    ano: valor("year"),
    mes: valor("month"),
    dia: valor("day"),
    hora: valor("hour"),
    minuto: valor("minute"),
  };
}

export function dataLocalDaData(data: Date, fusoHorario: string): string {
  const { ano, mes, dia } = partesNoFuso(data, fusoHorario);
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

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
    const local = partesNoFuso(new Date(estimativa), fusoHorario);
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

function diferencaEmDias(inicio: string, fim: string): number {
  return Math.round(
    (Date.parse(`${fim}T00:00:00.000Z`) -
      Date.parse(`${inicio}T00:00:00.000Z`)) /
      86_400_000,
  );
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
  if (inicio < new Date(agora.getTime() + perfil.antecedenciaMinimaMinutos * 60_000)) {
    throw new ErroAplicacao("CONFLITO", "O horário não respeita a antecedência mínima.");
  }

  const dataLocal = dataLocalDaData(inicio, perfil.fusoHorario);
  const hojeLocal = dataLocalDaData(agora, perfil.fusoHorario);
  const diasAdiante = diferencaEmDias(hojeLocal, dataLocal);
  if (diasAdiante < 0 || diasAdiante > perfil.janelaAgendamentoDias) {
    throw new ErroAplicacao("CONFLITO", "O horário está fora da janela da agenda.");
  }

  const partesInicio = partesNoFuso(inicio, perfil.fusoHorario);
  const partesFim = partesNoFuso(fim, perfil.fusoHorario);
  if (
    partesInicio.ano !== partesFim.ano ||
    partesInicio.mes !== partesFim.mes ||
    partesInicio.dia !== partesFim.dia
  ) {
    throw new ErroAplicacao("CONFLITO", "O atendimento deve terminar no mesmo dia.");
  }

  const diaDaSemana = new Date(`${dataLocal}T00:00:00.000Z`).getUTCDay();
  const inicioMinutos = partesInicio.hora * 60 + partesInicio.minuto;
  const fimMinutos = partesFim.hora * 60 + partesFim.minuto;
  const janela = await banco.janelaAtendimento.findFirst({
    where: {
      perfilProfissionalId: perfil.id,
      diaDaSemana,
      inicioMinutos: { lte: inicioMinutos },
      fimMinutos: { gte: fimMinutos },
    },
  });
  if (!janela) {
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
): Promise<readonly HorarioDisponivelDTO[]> {
  const prisma = obterPrisma();
  const perfil = await obterPerfilPublicavelPorSlug(perfilSlug);
  const agora = new Date();
  const hojeLocal = dataLocalDaData(agora, perfil.fusoHorario);
  const diasAdiante = diferencaEmDias(hojeLocal, dataLocal);

  if (diasAdiante < 0 || diasAdiante > perfil.janelaAgendamentoDias) {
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
  const antecedencia = new Date(
    agora.getTime() + perfil.antecedenciaMinimaMinutos * 60_000,
  );

  return intervalos.flatMap((intervalo) => {
    const inicio = dataLocalParaUtc(
      dataLocal,
      intervalo.inicioMinutos,
      perfil.fusoHorario,
    );
    const fim = new Date(inicio.getTime() + resumo.duracaoTotalMinutos * 60_000);
    const ocupado = ocupacoes.some(
      (ocupacao) => ocupacao.inicio < fim && ocupacao.fim > inicio,
    );

    if (inicio < antecedencia || ocupado) return [];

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
    },
    cliente: {
      nome: reserva.clienteNome,
      email: reserva.clienteEmail,
      telefoneWhatsapp: reserva.clienteTelefoneWhatsapp,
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
