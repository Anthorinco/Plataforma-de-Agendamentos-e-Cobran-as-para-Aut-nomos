"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import { obterClerkUsuarioIdOpcional } from "@/compartilhado/autenticacao";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { registrarTentativaPublica } from "@/compartilhado/limite-publico";
import { obterPrisma } from "@/compartilhado/prisma";
import { validarTokenTurnstile } from "@/compartilhado/turnstile";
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
  inclusaoReservaDTO,
  paraReservaDTO,
} from "@/modulos/agenda/consultas";
import { cicloReserva } from "@/modulos/agenda/ciclo-reserva";
import { exigirMembroDoPerfil } from "@/modulos/equipe/consultas";
import { obterHojeNoFuso, obterIntervaloMesNoFuso } from "@/modulos/agenda/calendario";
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

export async function obterDesempenhoMensalAction(): Promise<ResultadoAction<{
  mes: string;
  valorConcluidoCentavos: number;
  aReceberCentavos: number;
  atendimentosConcluidos: number;
  ticketMedioPorClienteCentavos: number;
  servicoMaisVendido: string | null;
}>> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(false);
    const mes = obterHojeNoFuso(perfil.fusoHorario, new Date()).slice(0, 7);
    const intervalo = obterIntervaloMesNoFuso(mes, perfil.fusoHorario);
    const reservas = await (await obterPrisma()).reserva.findMany({
      where: { perfilProfissionalId: perfil.id, inicio: { gte: intervalo.inicio, lt: intervalo.fim }, estado: { in: ["CONCLUIDA", "CONFIRMADA"] } },
      select: { estado: true, clienteTelefoneWhatsapp: true, precoTotalCentavos: true, valorAntecipadoCentavos: true, pagamentoConfirmadoEm: true, pagamentoPresencialConfirmado: true, servicos: { select: { nome: true } } },
    });
    let valorConcluidoCentavos = 0;
    let aReceberCentavos = 0;
    let atendimentosConcluidos = 0;
    const clientes = new Set<string>();
    const servicos = new Map<string, number>();
    for (const reserva of reservas) {
      if (reserva.estado === "CONFIRMADA") {
        aReceberCentavos += reserva.pagamentoPresencialConfirmado ? 0 : Math.max(0, reserva.precoTotalCentavos - (reserva.pagamentoConfirmadoEm ? reserva.valorAntecipadoCentavos : 0));
        continue;
      }
      valorConcluidoCentavos += reserva.precoTotalCentavos;
      atendimentosConcluidos += 1;
      clientes.add(reserva.clienteTelefoneWhatsapp);
      for (const { nome } of reserva.servicos) servicos.set(nome, (servicos.get(nome) ?? 0) + 1);
    }
    const servicoMaisVendido = [...servicos].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"))[0]?.[0] ?? null;
    return {
      mes,
      valorConcluidoCentavos,
      aReceberCentavos,
      atendimentosConcluidos,
      ticketMedioPorClienteCentavos: clientes.size ? Math.round(valorConcluidoCentavos / clientes.size) : 0,
      servicoMaisVendido,
    };
  });
}

export async function salvarGradeSemanalAction(
  input: SalvarGradeSemanalInput,
): Promise<ResultadoAction<GradeSemanalDTO>> {
  return executarComValidacao(
    salvarGradeSemanalSchema,
    input,
    async ({ janelas, membroEquipeId }) => {
      const perfil = await exigirPerfilProfissional(true);
      const prisma = await obterPrisma();
      const registros = await prisma.$transaction(async (transacao) => {
        if (membroEquipeId) await exigirMembroDoPerfil(transacao, perfil.id, membroEquipeId);
        await transacao.janelaAtendimento.deleteMany({
          where: { perfilProfissionalId: perfil.id, membroEquipeId: membroEquipeId ?? null },
        });
        if (janelas.length) {
          await transacao.janelaAtendimento.createMany({
            data: janelas.map((janela) => ({
              ...janela,
              perfilProfissionalId: perfil.id,
              membroEquipeId: membroEquipeId ?? null,
            })),
          });
        }
        return transacao.janelaAtendimento.findMany({
          where: { perfilProfissionalId: perfil.id, membroEquipeId: membroEquipeId ?? null },
          orderBy: [{ diaDaSemana: "asc" }, { inicioMinutos: "asc" }],
        });
      });

      revalidatePath("/painel/agenda");
      revalidatePath("/painel/equipe");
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

export async function obterMinhaGradeSemanalAction(input?: { membroEquipeId: string | null }): Promise<
  ResultadoAction<GradeSemanalDTO>
> {
  return executarComValidacao(z.object({ membroEquipeId: z.string().cuid().nullable() }).strict().optional(), input, async (dados) => {
    const perfil = await exigirPerfilProfissional(false);
    if (dados?.membroEquipeId) await exigirMembroDoPerfil(await obterPrisma(), perfil.id, dados.membroEquipeId);
    const janelas = await (await obterPrisma()).janelaAtendimento.findMany({
      where: { perfilProfissionalId: perfil.id, membroEquipeId: dados?.membroEquipeId ?? null },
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
      const prisma = await obterPrisma();
      const inicio = new Date(dados.inicio);
      if (dados.membroEquipeId) await exigirMembroDoPerfil(prisma, perfil.id, dados.membroEquipeId);
      const fim = new Date(dados.fim);
      const sobreposto = await prisma.bloqueioAgenda.findFirst({
        where: {
          perfilProfissionalId: perfil.id,
          membroEquipeId: dados.membroEquipeId ?? null,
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
          membroEquipeId: dados.membroEquipeId ?? null,
          inicio,
          fim,
          motivo: dados.motivo,
        },
      });
      revalidatePath("/painel/agenda");
      revalidatePath("/painel/equipe");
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
      const prisma = await obterPrisma();
      const bloqueio = await prisma.bloqueioAgenda.findFirst({
        where: { id: bloqueioId, perfilProfissionalId: perfil.id },
      });
      if (!bloqueio) {
        throw new ErroAplicacao("NAO_ENCONTRADO", "O bloqueio não foi encontrado.");
      }
      await prisma.bloqueioAgenda.delete({ where: { id: bloqueioId } });
      revalidatePath("/painel/agenda");
      revalidatePath("/painel/equipe");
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
      if (dados.membroEquipeId) await exigirMembroDoPerfil(await obterPrisma(), perfil.id, dados.membroEquipeId);
      const bloqueios = await (await obterPrisma()).bloqueioAgenda.findMany({
        where: {
          perfilProfissionalId: perfil.id,
          membroEquipeId: dados.membroEquipeId ?? null,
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
    async ({ perfilSlug, servicoIds, dataLocal, membroEquipeId, tokenReserva }) => {
      await registrarTentativaPublica("CONSULTAR_DISPONIBILIDADE", 120, 15);
      if (tokenReserva) {
        const reserva = await (await obterPrisma()).reserva.findUnique({ where: { tokenPublico: tokenReserva }, include: { perfilProfissional: { select: { slug: true } }, servicos: { select: { servicoId: true } } } });
        if (!reserva || reserva.perfilProfissional.slug !== perfilSlug) throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
        return calcularHorariosDisponiveis(perfilSlug, reserva.servicos.map(({ servicoId }) => servicoId), dataLocal, reserva.id, reserva.membroEquipeId);
      }
      return calcularHorariosDisponiveis(perfilSlug, servicoIds, dataLocal, null, membroEquipeId ?? null);
    },
  );
}

export async function criarReservaAction(
  input: CriarReservaInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(criarReservaSchema, input, async (dados) => {
    await registrarTentativaPublica("CRIAR_RESERVA", 10, 15);
    if (dados.tokenTurnstile) {
      await validarTokenTurnstile(dados.tokenTurnstile);
    } else if (process.env.TURNSTILE_SECRET_KEY) {
      throw new ErroAplicacao(
        "DADOS_INVALIDOS",
        "A verificação contra robôs é obrigatória.",
        [{ campo: "tokenTurnstile", mensagens: ["Confirme que você não é um robô."] }],
      );
    }
    const clienteClerkUsuarioId = await obterClerkUsuarioIdOpcional();
    const reserva = await cicloReserva.criar({
      dados,
      clienteClerkUsuarioId,
      origem: "CLIENTE",
    });

    revalidatePath(`/p/${dados.perfilSlug}`);
    revalidatePath("/painel/agenda");
    return reserva;
  });
}

export async function obterReservaPublicaAction(
  input: ObterReservaPublicaInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(
    obterReservaPublicaSchema,
    input,
    async ({ tokenReserva }) => {
      await registrarTentativaPublica("CONSULTAR_RESERVA", 30, 15);
      return cicloReserva.obterPorToken(tokenReserva, "CLIENTE");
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
      const reserva = await cicloReserva.informarPagamento({
        dados: { tokenReserva },
        origem: "CLIENTE",
      });
      revalidatePath(`/reserva/${tokenReserva}`);
      revalidatePath("/painel/agenda");
      return reserva;
    },
  );
}

export async function decidirReservaAction(
  input: DecidirReservaInput,
): Promise<ResultadoAction<ReservaDTO>> {
  return executarComValidacao(decidirReservaSchema, input, async (dados) => {
    const perfil = await exigirPerfilProfissional(true);
    const reserva = await cicloReserva.decidir({
      dados,
      perfilProfissionalId: perfil.id,
    });
    revalidatePath("/painel");
    revalidatePath("/painel/agenda");
    revalidatePath(`/reserva/${reserva.tokenPublico}`);
    return reserva;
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
      const reserva = await cicloReserva.solicitarAlteracao({
        dados,
        origem: "CLIENTE",
      });
      revalidatePath(`/reserva/${dados.tokenReserva}`);
      revalidatePath("/painel/agenda");
      return reserva;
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
      const reserva = await cicloReserva.decidirAlteracao({
        dados,
        perfilProfissionalId: perfil.id,
      });
      revalidatePath("/painel/agenda");
      revalidatePath(`/reserva/${reserva.tokenPublico}`);
      return reserva;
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
      const reserva = await cicloReserva.registrarResultado({
        dados,
        perfilProfissionalId: perfil.id,
      });
      revalidatePath("/painel/agenda");
      revalidatePath(`/reserva/${reserva.tokenPublico}`);
      return reserva;
    },
  );
}

export async function listarMinhasReservasPendentesAction(): Promise<
  ResultadoAction<readonly ReservaDTO[]>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(false);
    const reservas = await (await obterPrisma()).reserva.findMany({
      where: {
        perfilProfissionalId: perfil.id,
        estado: "AGUARDANDO_CONFIRMACAO",
        inicio: { gte: new Date() },
      },
      orderBy: [{ inicio: "asc" }, { id: "asc" }],
      include: inclusaoReservaDTO,
    });
    return reservas.map((reserva) => paraReservaDTO(reserva, "PROFISSIONAL"));
  });
}

export async function listarMinhaAgendaAction(
  input: ListarAgendaInput,
): Promise<ResultadoAction<ResumoAgendaDTO>> {
  return executarComValidacao(listarAgendaSchema, input, async (dados) => {
    const perfil = await exigirPerfilProfissional(false);
    const prisma = await obterPrisma();
    if (dados.membroEquipeId) await exigirMembroDoPerfil(prisma, perfil.id, dados.membroEquipeId);
    const reservas = await prisma.reserva.findMany({
      where: {
        perfilProfissionalId: perfil.id,
        membroEquipeId: dados.membroEquipeId ?? undefined,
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
    const agora = new Date();
    for (const reserva of reservas) {
      const estadoEfetivo =
        reserva.estado === "AGUARDANDO_PAGAMENTO" &&
        reserva.expiraEm !== null &&
        reserva.expiraEm <= agora
          ? "EXPIRADA"
          : reserva.estado;
      const antecipadoRecebido = reserva.pagamentoConfirmadoEm
        ? reserva.valorAntecipadoCentavos
        : 0;
      recebidosCentavos += antecipadoRecebido;
      if (reserva.pagamentoPresencialConfirmado) {
        recebidosCentavos += reserva.precoTotalCentavos - antecipadoRecebido;
      }
      if (
        ["AGUARDANDO_PAGAMENTO", "AGUARDANDO_CONFIRMACAO"].includes(
          estadoEfetivo,
        )
      ) {
        pendentesCentavos +=
          reserva.valorAntecipadoCentavos - antecipadoRecebido;
      }
      if (
        ["CONFIRMADA", "ALTERACAO_SOLICITADA"].includes(estadoEfetivo) &&
        !reserva.pagamentoPresencialConfirmado
      ) {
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
