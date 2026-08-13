"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import { obterClerkUsuarioIdOpcional } from "@/compartilhado/autenticacao";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { registrarTentativaPublica } from "@/compartilhado/limite-publico";
import { obterPrisma } from "@/compartilhado/prisma";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import type {
  BloqueioAgendaDTO,
  CalcularHorariosDisponiveisInput,
  CriarBloqueioAgendaInput,
  CriarReservaInput,
  DecidirReservaInput,
  DecidirSolicitacaoAlteracaoInput,
  GradeSemanalDTO,
  HorarioDisponivelDTO,
  InformarPagamentoInput,
  ListarAgendaInput,
  ListarBloqueiosAgendaInput,
  ObterReservaPublicaInput,
  RegistrarResultadoAtendimentoInput,
  RemoverBloqueioAgendaInput,
  ReservaDTO,
  ResumoAgendaDTO,
  SalvarGradeSemanalInput,
  SolicitarAlteracaoReservaInput,
} from "@/modulos/agenda/contratos";
import {
  calcularHorariosDisponiveis,
  dataLocalDaData,
  expirarReservasPendentes,
  inclusaoReservaDTO,
  obterReservaPorToken,
  paraReservaDTO,
  validarIntervaloDisponivel,
} from "@/modulos/agenda/consultas";
import {
  calcularHorariosDisponiveisSchema,
  criarBloqueioAgendaSchema,
  criarReservaSchema,
  decidirReservaSchema,
  decidirSolicitacaoAlteracaoSchema,
  informarPagamentoSchema,
  listarAgendaSchema,
  listarBloqueiosAgendaSchema,
  obterReservaPublicaSchema,
  registrarResultadoAtendimentoSchema,
  removerBloqueioAgendaSchema,
  salvarGradeSemanalSchema,
  solicitarAlteracaoReservaSchema,
} from "@/modulos/agenda/esquemas";
import { decidirEstadoReserva } from "@/modulos/agenda/regras";
import { obterPerfilPublicavelPorSlug } from "@/modulos/perfis/consultas";
import { assinaturaPermiteReservas } from "@/modulos/perfis/regras";
import { calcularCombinacaoServicos } from "@/modulos/servicos";

function paraBloqueioDTO(bloqueio: {
  id: string;
  inicio: Date;
  fim: Date;
  motivo: string | null;
}): BloqueioAgendaDTO {
  return {
    id: bloqueio.id,
    inicio: bloqueio.inicio.toISOString(),
    fim: bloqueio.fim.toISOString(),
    motivo: bloqueio.motivo,
  };
}

export async function salvarGradeSemanalAction(
  input: SalvarGradeSemanalInput,
): Promise<ResultadoAction<GradeSemanalDTO>> {
  return executarComValidacao(
    salvarGradeSemanalSchema,
    input,
    async ({ janelas }) => {
      const perfil = await exigirPerfilProfissional(true);
      const prisma = obterPrisma();
      const registros = await prisma.$transaction(async (transacao) => {
        await transacao.janelaAtendimento.deleteMany({
          where: { perfilProfissionalId: perfil.id },
        });
        if (janelas.length) {
          await transacao.janelaAtendimento.createMany({
            data: janelas.map((janela) => ({
              ...janela,
              perfilProfissionalId: perfil.id,
            })),
          });
        }
        return transacao.janelaAtendimento.findMany({
          where: { perfilProfissionalId: perfil.id },
          orderBy: [{ diaDaSemana: "asc" }, { inicioMinutos: "asc" }],
        });
      });

      revalidatePath("/painel/agenda");
      revalidatePath(`/p/${perfil.slug}`);
      revalidatePath("/profissionais");

      return {
        janelas: registros.map(({ id, diaDaSemana, inicioMinutos, fimMinutos }) => ({
          id,
          diaDaSemana: diaDaSemana as 0 | 1 | 2 | 3 | 4 | 5 | 6,
          inicioMinutos,
          fimMinutos,
        })),
      };
    },
  );
}

export async function obterMinhaGradeSemanalAction(): Promise<
  ResultadoAction<GradeSemanalDTO>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(false);
    const janelas = await obterPrisma().janelaAtendimento.findMany({
      where: { perfilProfissionalId: perfil.id },
      orderBy: [{ diaDaSemana: "asc" }, { inicioMinutos: "asc" }],
    });
    return {
      janelas: janelas.map(({ id, diaDaSemana, inicioMinutos, fimMinutos }) => ({
        id,
        diaDaSemana: diaDaSemana as 0 | 1 | 2 | 3 | 4 | 5 | 6,
        inicioMinutos,
        fimMinutos,
      })),
    };
  });
}

export async function criarBloqueioAgendaAction(
  input: CriarBloqueioAgendaInput,
): Promise<ResultadoAction<BloqueioAgendaDTO>> {
  return executarComValidacao(
    criarBloqueioAgendaSchema,
    input,
    async (dados) => {
      const perfil = await exigirPerfilProfissional(true);
      const prisma = obterPrisma();
      const inicio = new Date(dados.inicio);
      const fim = new Date(dados.fim);
      const sobreposto = await prisma.bloqueioAgenda.findFirst({
        where: {
          perfilProfissionalId: perfil.id,
          inicio: { lt: fim },
          fim: { gt: inicio },
        },
      });
      if (sobreposto) {
        throw new ErroAplicacao("CONFLITO", "Já existe um bloqueio nesse período.");
      }
      const bloqueio = await prisma.bloqueioAgenda.create({
        data: {
          perfilProfissionalId: perfil.id,
          inicio,
          fim,
          motivo: dados.motivo,
        },
      });
      revalidatePath("/painel/agenda");
      revalidatePath(`/p/${perfil.slug}`);
      return paraBloqueioDTO(bloqueio);
    },
  );
}

export async function removerBloqueioAgendaAction(
  input: RemoverBloqueioAgendaInput,
): Promise<ResultadoAction<{ bloqueioId: string }>> {
  return executarComValidacao(
    removerBloqueioAgendaSchema,
    input,
    async ({ bloqueioId }) => {
      const perfil = await exigirPerfilProfissional(true);
      const prisma = obterPrisma();
      const bloqueio = await prisma.bloqueioAgenda.findFirst({
        where: { id: bloqueioId, perfilProfissionalId: perfil.id },
      });
      if (!bloqueio) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "O bloqueio não foi encontrado.");
      }
      await prisma.bloqueioAgenda.delete({ where: { id: bloqueioId } });
      revalidatePath("/painel/agenda");
      revalidatePath(`/p/${perfil.slug}`);
      return { bloqueioId };
    },
  );
}

export async function listarMeusBloqueiosAgendaAction(
  input: ListarBloqueiosAgendaInput,
): Promise<ResultadoAction<readonly BloqueioAgendaDTO[]>> {
  return executarComValidacao(
    listarBloqueiosAgendaSchema,
    input,
    async (dados) => {
      const perfil = await exigirPerfilProfissional(false);
      const bloqueios = await obterPrisma().bloqueioAgenda.findMany({
        where: {
          perfilProfissionalId: perfil.id,
          inicio: { lt: new Date(dados.fim) },
          fim: { gt: new Date(dados.inicio) },
        },
        orderBy: { inicio: "asc" },
      });
      return bloqueios.map(paraBloqueioDTO);
    },
  );
}

export async function calcularHorariosDisponiveisAction(
  input: CalcularHorariosDisponiveisInput,
): Promise<ResultadoAction<readonly HorarioDisponivelDTO[]>> {
  return executarComValidacao(
    calcularHorariosDisponiveisSchema,
    input,
    async ({ perfilSlug, servicoIds, dataLocal }) => {
      await registrarTentativaPublica("CONSULTAR_DISPONIBILIDADE", 120, 1);
      return calcularHorariosDisponiveis(perfilSlug, servicoIds, dataLocal);
    },
  );
}

export async function criarReservaAction(
  input: CriarReservaInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(criarReservaSchema, input, async (dados) => {
    await registrarTentativaPublica("CRIAR_RESERVA", 10, 15);
    const perfilPublico = await obterPerfilPublicavelPorSlug(dados.perfilSlug);
    const horarios = await calcularHorariosDisponiveis(
      dados.perfilSlug,
      dados.servicoIds,
      dataLocalDaData(new Date(dados.inicio), perfilPublico.fusoHorario),
    );
    if (!horarios.some((horario) => horario.inicio === new Date(dados.inicio).toISOString())) {
      throw new ErroAplicacao("CONFLITO", "O horário não está mais disponível.");
    }

    const clienteClerkUsuarioId = await obterClerkUsuarioIdOpcional();
    const prisma = obterPrisma();
    const reserva = await prisma.$transaction(
      async (transacao) => {
        const perfil = await transacao.perfilProfissional.findUniqueOrThrow({
          where: { id: perfilPublico.id },
          include: { assinatura: true },
        });
        if (!assinaturaPermiteReservas(perfil.assinatura, new Date())) {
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
        const servicosOrdenados = dados.servicoIds.map((id) => porId.get(id));
        if (servicosOrdenados.some((servico) => !servico)) {
          throw new ErroAplicacao("NAO_ENCONTRADO", "Um serviço não está disponível.");
        }
        const selecionados = servicosOrdenados.filter(
          (servico) => servico !== undefined,
        );
        const resumo = calcularCombinacaoServicos(selecionados);
        const inicio = new Date(dados.inicio);
        const fim = new Date(
          inicio.getTime() + resumo.duracaoTotalMinutos * 60_000,
        );
        await validarIntervaloDisponivel(transacao, perfil, inicio, fim);
        const exigeAntecipacao = resumo.valorAntecipadoCentavos > 0;
        const criada = await transacao.reserva.create({
          data: {
            perfilProfissionalId: perfil.id,
            clienteClerkUsuarioId,
            clienteNome: dados.cliente.nome,
            clienteEmail: dados.cliente.email,
            clienteTelefoneWhatsapp: dados.cliente.telefoneWhatsapp,
            estado: exigeAntecipacao
              ? "AGUARDANDO_PAGAMENTO"
              : "AGUARDANDO_CONFIRMACAO",
            inicio,
            fim,
            observacoes: dados.observacoes,
            precoTotalCentavos: resumo.precoTotalCentavos,
            valorAntecipadoCentavos: resumo.valorAntecipadoCentavos,
            instrucoesCobrancaExterna: exigeAntecipacao
              ? perfil.instrucoesCobrancaExterna
              : null,
            expiraEm: exigeAntecipacao
              ? new Date(Date.now() + 30 * 60_000)
              : null,
            servicos: {
              create: selecionados.map((servico, ordem) => ({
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
          },
        });
        return transacao.reserva.findUniqueOrThrow({
          where: { id: criada.id },
          include: inclusaoReservaDTO,
        });
      },
      { isolationLevel: "Serializable" },
    );

    revalidatePath(`/p/${perfilPublico.slug}`);
    revalidatePath("/painel/agenda");
    return paraReservaDTO(reserva, "CLIENTE");
  });
}

export async function obterReservaPublicaAction(
  input: ObterReservaPublicaInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(
    obterReservaPublicaSchema,
    input,
    async ({ tokenReserva }) => {
      await registrarTentativaPublica("CONSULTAR_RESERVA", 120, 1);
      return paraReservaDTO(await obterReservaPorToken(tokenReserva), "CLIENTE");
    },
  );
}

export async function informarPagamentoAction(
  input: InformarPagamentoInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(
    informarPagamentoSchema,
    input,
    async ({ tokenReserva }) => {
      await registrarTentativaPublica("INFORMAR_PAGAMENTO", 10, 15);
      const atual = await obterReservaPorToken(tokenReserva);
      if (atual.estado !== "AGUARDANDO_PAGAMENTO") {
        throw new ErroAplicacao("ESTADO_INVALIDO", "A reserva não aguarda pagamento.");
      }
      const reserva = await obterPrisma().reserva.update({
        where: { id: atual.id },
        data: {
          estado: "AGUARDANDO_CONFIRMACAO",
          pagamentoInformadoEm: new Date(),
          expiraEm: null,
        },
        include: inclusaoReservaDTO,
      });
      revalidatePath(`/reserva/${tokenReserva}`);
      revalidatePath("/painel/agenda");
      return paraReservaDTO(reserva, "CLIENTE");
    },
  );
}

export async function decidirReservaAction(
  input: DecidirReservaInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(decidirReservaSchema, input, async (dados) => {
    const perfil = await exigirPerfilProfissional(true);
    const prisma = obterPrisma();
    const atual = await prisma.reserva.findFirst({
      where: { id: dados.reservaId, perfilProfissionalId: perfil.id },
    });
    if (!atual) {
      throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
    }
    const estado = decidirEstadoReserva(atual.estado, dados.decisao);
    const reserva = await prisma.reserva.update({
      where: { id: atual.id },
      data: {
        estado,
        motivoRecusa: dados.decisao === "RECUSAR" ? dados.motivo : null,
        pagamentoConfirmadoEm:
          dados.decisao === "CONFIRMAR" && atual.valorAntecipadoCentavos > 0
            ? new Date()
            : null,
      },
      include: inclusaoReservaDTO,
    });
    revalidatePath("/painel/agenda");
    revalidatePath(`/reserva/${reserva.tokenPublico}`);
    return paraReservaDTO(reserva, "PROFISSIONAL");
  });
}

export async function solicitarAlteracaoReservaAction(
  input: SolicitarAlteracaoReservaInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(
    solicitarAlteracaoReservaSchema,
    input,
    async (dados) => {
      await registrarTentativaPublica("SOLICITAR_ALTERACAO", 10, 15);
      const atual = await obterReservaPorToken(dados.tokenReserva);
      const estadosPermitidos = [
        "AGUARDANDO_PAGAMENTO",
        "AGUARDANDO_CONFIRMACAO",
        "CONFIRMADA",
      ] as const;
      if (!estadosPermitidos.includes(atual.estado as (typeof estadosPermitidos)[number])) {
        throw new ErroAplicacao("ESTADO_INVALIDO", "A reserva não aceita alterações.");
      }
      if (dados.tipo === "REMARCACAO" && atual.estado !== "CONFIRMADA") {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "Somente reservas confirmadas podem ser remarcadas.",
        );
      }
      if (dados.novoInicio) {
        const horarios = await calcularHorariosDisponiveis(
          atual.perfilProfissional.slug,
          atual.servicos.map(({ servicoId }) => servicoId),
          dataLocalDaData(
            new Date(dados.novoInicio),
            atual.perfilProfissional.fusoHorario,
          ),
        );
        if (!horarios.some(({ inicio }) => inicio === new Date(dados.novoInicio!).toISOString())) {
          throw new ErroAplicacao("CONFLITO", "O novo horário não está disponível.");
        }
      }
      const prisma = obterPrisma();
      const reserva = await prisma.$transaction(async (transacao) => {
        await transacao.solicitacaoAlteracaoReserva.create({
          data: {
            reservaId: atual.id,
            tipo: dados.tipo,
            motivo: dados.motivo,
            novoInicio: dados.novoInicio ? new Date(dados.novoInicio) : null,
            estadoAnterior: atual.estado,
          },
        });
        return transacao.reserva.update({
          where: { id: atual.id },
          data: { estado: "ALTERACAO_SOLICITADA" },
          include: inclusaoReservaDTO,
        });
      });
      revalidatePath(`/reserva/${dados.tokenReserva}`);
      revalidatePath("/painel/agenda");
      return paraReservaDTO(reserva, "CLIENTE");
    },
  );
}

export async function decidirSolicitacaoAlteracaoAction(
  input: DecidirSolicitacaoAlteracaoInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(
    decidirSolicitacaoAlteracaoSchema,
    input,
    async (dados) => {
      const perfil = await exigirPerfilProfissional(true);
      const prisma = obterPrisma();
      const reserva = await prisma.$transaction(
        async (transacao) => {
          const atual = await transacao.reserva.findFirst({
            where: { id: dados.reservaId, perfilProfissionalId: perfil.id },
            include: {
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
          let novoEstado = solicitacao.estadoAnterior;
          let novoInicio: Date | undefined;
          let novoFim: Date | undefined;
          if (dados.decisao === "APROVAR") {
            if (solicitacao.tipo === "CANCELAMENTO") {
              novoEstado = "CANCELADA";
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
                perfil,
                novoInicio,
                novoFim,
                atual.id,
              );
              novoEstado = "CONFIRMADA";
            }
          }
          await transacao.solicitacaoAlteracaoReserva.update({
            where: { id: solicitacao.id },
            data: {
              estado: dados.decisao === "APROVAR" ? "APROVADA" : "RECUSADA",
              motivoDecisao: dados.motivo,
              decididaEm: new Date(),
            },
          });
          if (novoInicio) {
            await transacao.notificacaoReserva.updateMany({
              where: { reservaId: atual.id, estado: "AGENDADA" },
              data: { estado: "CANCELADA" },
            });
          }
          return transacao.reserva.update({
            where: { id: atual.id },
            data: { estado: novoEstado, inicio: novoInicio, fim: novoFim },
            include: inclusaoReservaDTO,
          });
        },
        { isolationLevel: "Serializable" },
      );
      revalidatePath("/painel/agenda");
      revalidatePath(`/reserva/${reserva.tokenPublico}`);
      return paraReservaDTO(reserva, "PROFISSIONAL");
    },
  );
}

export async function registrarResultadoAtendimentoAction(
  input: RegistrarResultadoAtendimentoInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(
    registrarResultadoAtendimentoSchema,
    input,
    async (dados) => {
      const perfil = await exigirPerfilProfissional(true);
      const prisma = obterPrisma();
      const atual = await prisma.reserva.findFirst({
        where: { id: dados.reservaId, perfilProfissionalId: perfil.id },
      });
      if (!atual) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
      }
      if (atual.estado !== "CONFIRMADA" || atual.inicio > new Date()) {
        throw new ErroAplicacao(
          "ESTADO_INVALIDO",
          "O resultado só pode ser registrado após o início do atendimento.",
        );
      }
      const reserva = await prisma.reserva.update({
        where: { id: atual.id },
        data: {
          estado: dados.resultado,
          pagamentoPresencialConfirmado: dados.pagamentoPresencialConfirmado,
        },
        include: inclusaoReservaDTO,
      });
      revalidatePath("/painel/agenda");
      revalidatePath(`/reserva/${reserva.tokenPublico}`);
      return paraReservaDTO(reserva, "PROFISSIONAL");
    },
  );
}

export async function listarMinhaAgendaAction(
  input: ListarAgendaInput,
): Promise<ResultadoAction<ResumoAgendaDTO>> {
  return executarComValidacao(listarAgendaSchema, input, async (dados) => {
    const perfil = await exigirPerfilProfissional(false);
    const prisma = obterPrisma();
    await expirarReservasPendentes(prisma);
    const reservas = await prisma.reserva.findMany({
      where: {
        perfilProfissionalId: perfil.id,
        inicio: { lt: new Date(dados.fim) },
        fim: { gt: new Date(dados.inicio) },
        estado: dados.estados.length ? { in: [...dados.estados] } : undefined,
      },
      orderBy: { inicio: "asc" },
      include: inclusaoReservaDTO,
    });
    let recebidosCentavos = 0;
    let pendentesCentavos = 0;
    let previstosCentavos = 0;
    for (const reserva of reservas) {
      const antecipadoRecebido = reserva.pagamentoConfirmadoEm
        ? reserva.valorAntecipadoCentavos
        : 0;
      recebidosCentavos += antecipadoRecebido;
      if (reserva.pagamentoPresencialConfirmado) {
        recebidosCentavos += reserva.precoTotalCentavos - antecipadoRecebido;
      }
      if (
        ["AGUARDANDO_PAGAMENTO", "AGUARDANDO_CONFIRMACAO"].includes(
          reserva.estado,
        )
      ) {
        pendentesCentavos +=
          reserva.valorAntecipadoCentavos - antecipadoRecebido;
      }
      if (["CONFIRMADA", "ALTERACAO_SOLICITADA"].includes(reserva.estado)) {
        previstosCentavos += reserva.precoTotalCentavos - antecipadoRecebido;
      }
    }
    return {
      reservas: reservas.map((reserva) =>
        paraReservaDTO(reserva, "PROFISSIONAL"),
      ),
      valores: { recebidosCentavos, pendentesCentavos, previstosCentavos },
    };
  });
}
