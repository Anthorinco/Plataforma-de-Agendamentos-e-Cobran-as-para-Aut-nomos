import { Prisma } from "@/gerado/prisma/client";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { formatarDinheiro } from "@/compartilhado/formatacao";
import { obterPrisma } from "@/compartilhado/prisma";
import { normalizarTelefoneParaE164 } from "@/compartilhado/telefone";
import { calcularHorariosDisponiveis } from "@/modulos/agenda/consultas";
import { cicloReserva } from "@/modulos/agenda/ciclo-reserva";
import type { ClienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { clienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import type { MensagemEvolutionNormalizada } from "@/modulos/integracoes/whatsapp/esquemas";
import { entregarMensagemWhatsApp } from "@/modulos/integracoes/whatsapp/entregar-mensagem";
import { calcularCombinacaoServicos } from "@/modulos/servicos";

const DURACAO_SESSAO_MS = 30 * 60_000;
const DURACAO_BLOQUEIO_EVENTO_MS = 60_000;

type DadosSessao = Readonly<{
  servicoIds?: readonly string[];
  horariosDisponiveis?: readonly string[];
  inicio?: string;
}>;

type AtualizacaoSessao = Readonly<{
  etapa: string;
  dados: DadosSessao | null;
}>;

type RespostaBot = Readonly<{
  texto: string;
  atualizacaoSessao?: AtualizacaoSessao;
}>;

type IntegracaoDoWebhook = Readonly<{
  id: string;
  perfilProfissionalId: string;
  nomeInstancia: string;
  codigoAtivacaoPublico: string;
  estado: "DESCONECTADA" | "AGUARDANDO_QR" | "CONECTADA" | "ERRO";
  botAtivo: boolean;
}>;

export type ResultadoProcessamentoWhatsApp =
  | Readonly<{ estado: "IGNORADO" }>
  | Readonly<{ estado: "REPETIDO" }>
  | Readonly<{ estado: "PROCESSADO" }>;

export class ErroTemporarioWhatsApp extends Error {
  constructor() {
    super("O evento do WhatsApp poderá ser repetido.");
    this.name = "ErroTemporarioWhatsApp";
  }
}

function dadosDaSessao(valor: Prisma.JsonValue | null): DadosSessao {
  if (!valor || Array.isArray(valor) || typeof valor !== "object") return {};
  const objeto = valor as Record<string, unknown>;
  return {
    servicoIds: Array.isArray(objeto.servicoIds)
      ? objeto.servicoIds.filter((item): item is string => typeof item === "string")
      : undefined,
    horariosDisponiveis: Array.isArray(objeto.horariosDisponiveis)
      ? objeto.horariosDisponiveis.filter(
          (item): item is string => typeof item === "string",
        )
      : undefined,
    inicio: typeof objeto.inicio === "string" ? objeto.inicio : undefined,
  };
}

function codigoRecebido(texto: string): string | null {
  const resultado = /\bAGENDAJA\s+([A-Za-z0-9_-]{8,64})\b/i.exec(texto.trim());
  return resultado?.[1] ?? null;
}

function correlacaoDaMensagem(
  integracao: IntegracaoDoWebhook,
  mensagem: MensagemEvolutionNormalizada,
): string {
  return `whatsapp:${integracao.id}:${mensagem.mensagemId}`;
}

function menu(nomePublico: string, nomeCliente?: string | null): string {
  const saudacao = nomeCliente
    ? `Olá, *${nomeCliente}*! Este é o atendimento de *${nomePublico}* pelo AgendaJá.`
    : `Olá! Este é o atendimento de *${nomePublico}* pelo AgendaJá.`;

  return [
    saudacao,
    "",
    "Digite:",
    "1 — agendar um horário",
    "2 — consultar suas próximas reservas",
    "3 — informar que realizou o pagamento",
    "MENU — ver estas opções novamente",
  ].join("\n");
}

function dataHoraLocal(data: Date, fusoHorario: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: fusoHorario,
  }).format(data);
}

function respostaBot(
  texto: string,
  etapa: string,
  dados: DadosSessao | null,
): RespostaBot {
  return { texto, atualizacaoSessao: { etapa, dados } };
}

async function responderMenuOuAcao(
  integracao: IntegracaoDoWebhook,
  sessao: { etapa: string; dadosTemporarios: Prisma.JsonValue | null },
  mensagem: MensagemEvolutionNormalizada,
): Promise<RespostaBot> {
  const prisma = obterPrisma();
  const perfil = await prisma.perfilProfissional.findUnique({
    where: { id: integracao.perfilProfissionalId },
    select: { id: true, slug: true, nomePublico: true, fusoHorario: true },
  });
  if (!perfil) throw new ErroTemporarioWhatsApp();

  const comando = mensagem.texto.trim().toUpperCase();
  const dados = dadosDaSessao(sessao.dadosTemporarios);
  if (["MENU", "INICIO", "VOLTAR", "CANCELAR", "0"].includes(comando)) {
    return respostaBot(menu(perfil.nomePublico), "MENU_PRINCIPAL", null);
  }

  if (sessao.etapa === "MENU_PRINCIPAL") {
    if (["1", "AGENDAR", "SERVICOS"].includes(comando)) {
      const servicos = await prisma.servico.findMany({
        where: { perfilProfissionalId: perfil.id, ativo: true },
        orderBy: { criadoEm: "asc" },
        take: 20,
      });
      if (servicos.length === 0) {
        return { texto: "Não há serviços disponíveis no momento." };
      }
      return respostaBot(
        [
          "Escolha um ou mais serviços compatíveis, separados por vírgula:",
          "",
          ...servicos.map(
            (servico, indice) =>
              `${indice + 1} — ${servico.nome} (${formatarDinheiro(servico.precoCentavos)})`,
          ),
          "",
          "Exemplo: 1,2",
        ].join("\n"),
        "ESCOLHENDO_SERVICOS",
        { servicoIds: servicos.map(({ id }) => id) },
      );
    }

    if (["2", "CONSULTAR", "RESERVAS", "MINHAS RESERVAS"].includes(comando)) {
      const reservas = await prisma.reserva.findMany({
        where: {
          perfilProfissionalId: perfil.id,
          clienteTelefoneWhatsapp: {
            in: [
              mensagem.numeroTelefone,
              mensagem.numeroTelefone.startsWith("55")
                ? mensagem.numeroTelefone.slice(2)
                : `55${mensagem.numeroTelefone}`,
            ],
          },
          fim: { gt: new Date() },
          estado: {
            in: [
              "AGUARDANDO_PAGAMENTO",
              "AGUARDANDO_CONFIRMACAO",
              "CONFIRMADA",
              "ALTERACAO_SOLICITADA",
            ],
          },
        },
        orderBy: { inicio: "asc" },
        take: 5,
        include: { servicos: { orderBy: { ordem: "asc" } } },
      });
      if (reservas.length === 0) {
        return { texto: "Você não possui reservas futuras neste perfil." };
      }
      return {
        texto: [
          "Suas próximas reservas:",
          ...reservas.map(
            (reserva) =>
              `• ${dataHoraLocal(reserva.inicio, perfil.fusoHorario)} — ${reserva.servicos.map(({ nome }) => nome).join(", ")} — ${reserva.estado}`,
          ),
        ].join("\n"),
      };
    }

    if (["3", "PAGUEI", "PAGAMENTO"].includes(comando)) {
      const reserva = await prisma.reserva.findFirst({
        where: {
          perfilProfissionalId: perfil.id,
          clienteTelefoneWhatsapp: {
            in: [
              mensagem.numeroTelefone,
              mensagem.numeroTelefone.startsWith("55")
                ? mensagem.numeroTelefone.slice(2)
                : `55${mensagem.numeroTelefone}`,
            ],
          },
          estado: "AGUARDANDO_PAGAMENTO",
          expiraEm: { gt: new Date() },
        },
        orderBy: { criadoEm: "desc" },
        select: { tokenPublico: true },
      });
      if (!reserva) {
        return { texto: "Não há pagamento pendente para este número neste perfil." };
      }
      await cicloReserva.informarPagamento({
        dados: { tokenReserva: reserva.tokenPublico },
        origem: "WHATSAPP",
        correlacaoId: correlacaoDaMensagem(integracao, mensagem),
      });
      return {
        texto:
          "Pagamento informado. O horário seguirá bloqueado até a decisão do profissional no painel.",
      };
    }

    if (["SAIR", "FECHAR", "TCHAU", "FINALIZAR", "ENCERRAR"].includes(comando)) {
      return respostaBot(
        "Atendimento encerrado. Se precisar, envie MENU.",
        "FINALIZADA",
        null,
      );
    }

    // Se o cliente enviar qualquer texto não reconhecido enquanto estiver no menu principal,
    // silenciamos para evitar eco/spam em conversas humanas.
    return { texto: "" };
  }

  if (sessao.etapa === "ESCOLHENDO_SERVICOS") {
    const indices = [...new Set(
      mensagem.texto.split(",").map((item) => Number.parseInt(item.trim(), 10) - 1),
    )];
    const catalogo = dados.servicoIds ?? [];
    if (
      indices.length === 0 ||
      indices.length > 20 ||
      indices.some((indice) => !Number.isInteger(indice) || indice < 0 || indice >= catalogo.length)
    ) {
      return { texto: "Escolha usando os números exibidos. Exemplo: 1,2" };
    }
    const servicoIds = indices.map((indice) => catalogo[indice]);
    const servicos = await prisma.servico.findMany({
      where: { id: { in: servicoIds }, perfilProfissionalId: perfil.id, ativo: true },
    });
    try {
      calcularCombinacaoServicos(servicos);
    } catch {
      return {
        texto:
          "Esses serviços não podem ser combinados. Escolha serviços com o mesmo local.",
      };
    }
    return respostaBot(
      "Informe a data desejada no formato AAAA-MM-DD. Exemplo: 2026-09-15",
      "ESCOLHENDO_DATA",
      { servicoIds },
    );
  }

  if (sessao.etapa === "ESCOLHENDO_DATA") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(mensagem.texto.trim()) || !dados.servicoIds) {
      return { texto: "Informe uma data válida no formato AAAA-MM-DD." };
    }
    const horarios = await calcularHorariosDisponiveis(
      perfil.slug,
      dados.servicoIds,
      mensagem.texto.trim(),
    );
    const exibidos = horarios.slice(0, 8);
    if (exibidos.length === 0) {
      return { texto: "Não há horários livres nessa data. Envie outra data." };
    }
    return respostaBot(
      [
        "Escolha um horário:",
        ...exibidos.map(
          ({ inicio }, indice) =>
            `${indice + 1} — ${dataHoraLocal(new Date(inicio), perfil.fusoHorario)}`,
        ),
      ].join("\n"),
      "ESCOLHENDO_HORARIO",
      {
        servicoIds: dados.servicoIds,
        horariosDisponiveis: exibidos.map(({ inicio }) => inicio),
      },
    );
  }

  if (sessao.etapa === "ESCOLHENDO_HORARIO") {
    const indice = Number.parseInt(mensagem.texto.trim(), 10) - 1;
    const inicio = dados.horariosDisponiveis?.[indice];
    if (!inicio || !dados.servicoIds) {
      return { texto: "Escolha um dos números de horário exibidos." };
    }
    return respostaBot(
      "Para concluir, informe seu nome completo.",
      "SOLICITANDO_NOME",
      { servicoIds: dados.servicoIds, inicio },
    );
  }

  if (sessao.etapa === "SOLICITANDO_NOME") {
    const nome = mensagem.texto.trim();
    if (nome.length < 2 || nome.length > 120 || !dados.inicio || !dados.servicoIds) {
      return { texto: "Informe um nome entre 2 e 120 caracteres." };
    }
    try {
      const reserva = await cicloReserva.criar({
        dados: {
          perfilSlug: perfil.slug,
          servicoIds: dados.servicoIds,
          inicio: dados.inicio,
          cliente: {
            nome,
            email: `${mensagem.numeroTelefone}@whatsapp.invalid`,
            telefoneWhatsapp: normalizarTelefoneParaE164(mensagem.numeroTelefone),
          },
          observacoes: null,
        },
        clienteClerkUsuarioId: null,
        origem: "WHATSAPP",
        correlacaoId: correlacaoDaMensagem(integracao, mensagem),
        chaveIdempotenciaOrigem: `whatsapp:${integracao.id}:${mensagem.mensagemId}`,
      });
      return respostaBot(
        reserva.estado === "AGUARDANDO_PAGAMENTO"
          ? `Pré-reserva criada. Informe o pagamento em até 30 minutos e depois envie PAGUEI. Total: ${formatarDinheiro(reserva.precoTotalCentavos)}.`
          : "Reserva criada e aguardando a confirmação do profissional no painel.",
        "FINALIZADA",
        null,
      );
    } catch (erro) {
      if (erro instanceof ErroAplicacao) {
        return respostaBot(
          `${erro.message} Envie 1 para tentar outro horário.`,
          "MENU_PRINCIPAL",
          null,
        );
      }
      throw erro;
    }
  }

  return { texto: "" };
}

async function reivindicarEvento(
  integracaoId: string,
  mensagemId: string,
): Promise<
  | Readonly<{ tipo: "PROCESSAR"; id: string }>
  | Readonly<{ tipo: "REPETIDO"; id: string }>
  | Readonly<{ tipo: "EM_PROCESSAMENTO" }>
> {
  const prisma = obterPrisma();
  const agora = new Date();
  const bloqueadoAte = new Date(agora.getTime() + DURACAO_BLOQUEIO_EVENTO_MS);
  try {
    const criado = await prisma.eventoWhatsAppRecebido.create({
      data: {
        integracaoWhatsAppId: integracaoId,
        mensagemId,
        estado: "PROCESSANDO",
        tentativas: 1,
        bloqueadoAte,
      },
      select: { id: true },
    });
    return { tipo: "PROCESSAR", id: criado.id };
  } catch (erro) {
    if (!(erro instanceof Prisma.PrismaClientKnownRequestError) || erro.code !== "P2002") {
      throw erro;
    }
  }

  const existente = await prisma.eventoWhatsAppRecebido.findUnique({
    where: { integracaoWhatsAppId_mensagemId: { integracaoWhatsAppId: integracaoId, mensagemId } },
  });
  if (!existente) return { tipo: "EM_PROCESSAMENTO" };
  if (existente.estado === "PROCESSADO") {
    return { tipo: "REPETIDO", id: existente.id };
  }
  if (existente.estado === "PROCESSANDO" && existente.bloqueadoAte && existente.bloqueadoAte > agora) {
    return { tipo: "EM_PROCESSAMENTO" };
  }
  const atualizado = await prisma.eventoWhatsAppRecebido.updateMany({
    where: {
      id: existente.id,
      OR: [
        { estado: { in: ["RECEBIDO", "FALHOU"] } },
        { estado: "PROCESSANDO", bloqueadoAte: { lte: agora } },
      ],
    },
    data: {
      estado: "PROCESSANDO",
      tentativas: { increment: 1 },
      bloqueadoAte,
      erroCodigo: null,
    },
  });
  return atualizado.count === 1
    ? { tipo: "PROCESSAR", id: existente.id }
    : { tipo: "EM_PROCESSAMENTO" };
}

export async function processarEventoWhatsApp(
  integracao: IntegracaoDoWebhook,
  mensagem: MensagemEvolutionNormalizada,
  adapter: ClienteEvolution = clienteEvolution,
): Promise<ResultadoProcessamentoWhatsApp> {
  if (
    mensagem.instancia !== integracao.nomeInstancia ||
    !integracao.botAtivo ||
    integracao.estado !== "CONECTADA"
  ) {
    return { estado: "IGNORADO" };
  }

  const prisma = obterPrisma();
  const agora = new Date();
  let sessao = await prisma.sessaoWhatsApp.findUnique({
    where: {
      integracaoWhatsAppId_numeroTelefone: {
        integracaoWhatsAppId: integracao.id,
        numeroTelefone: mensagem.numeroTelefone,
      },
    },
  });
  const ativa = Boolean(
    sessao && sessao.expiraEm > agora && sessao.etapa !== "FINALIZADA",
  );
  const comandoTexto = mensagem.texto.trim().toUpperCase();
  const ativacaoValida =
    codigoRecebido(mensagem.texto) === integracao.codigoAtivacaoPublico;
  const COMANDOS_ATIVACAO_EXPLICITA = new Set([
    "MENU",
    "INICIO",
    "0",
    "AGENDAR",
    "SERVICOS",
    "RESERVAS",
    "CONSULTAR",
    "MINHAS RESERVAS",
    "PAGUEI",
    "PAGAMENTO",
  ]);
  const comandoAtivacaoValido = COMANDOS_ATIVACAO_EXPLICITA.has(comandoTexto);

  if (!ativa && !ativacaoValida && !comandoAtivacaoValido) {
    return { estado: "IGNORADO" };
  }

  const evento = await reivindicarEvento(integracao.id, mensagem.mensagemId);
  if (evento.tipo === "EM_PROCESSAMENTO") throw new ErroTemporarioWhatsApp();
  if (evento.tipo === "REPETIDO") {
    const entrega = await prisma.entregaMensagemWhatsApp.findUnique({
      where: { eventoWhatsAppRecebidoId: evento.id },
      select: { id: true },
    });
    if (entrega) {
      const resultado = await entregarMensagemWhatsApp(entrega.id, adapter);
      if (resultado === "ADIADA") throw new ErroTemporarioWhatsApp();
    }
    return { estado: "REPETIDO" };
  }

  try {
    let resposta: RespostaBot;
    if (!ativa) {
      sessao = await prisma.sessaoWhatsApp.upsert({
        where: {
          integracaoWhatsAppId_numeroTelefone: {
            integracaoWhatsAppId: integracao.id,
            numeroTelefone: mensagem.numeroTelefone,
          },
        },
        update: {
          etapa: "MENU_PRINCIPAL",
          dadosTemporarios: Prisma.JsonNull,
          ativadaEm: agora,
          expiraEm: new Date(agora.getTime() + DURACAO_SESSAO_MS),
        },
        create: {
          integracaoWhatsAppId: integracao.id,
          numeroTelefone: mensagem.numeroTelefone,
          etapa: "MENU_PRINCIPAL",
          expiraEm: new Date(agora.getTime() + DURACAO_SESSAO_MS),
        },
      });

      if (
        [
          "AGENDAR",
          "SERVICOS",
          "RESERVAS",
          "CONSULTAR",
          "MINHAS RESERVAS",
          "PAGUEI",
          "PAGAMENTO",
        ].includes(comandoTexto)
      ) {
        resposta = await responderMenuOuAcao(integracao, sessao, mensagem);
      } else {
        const perfil = await prisma.perfilProfissional.findUnique({
          where: { id: integracao.perfilProfissionalId },
          select: { nomePublico: true },
        });
        if (!perfil) throw new ErroTemporarioWhatsApp();
        resposta = {
          texto: menu(perfil.nomePublico),
        };
      }
    } else if (sessao) {
      resposta = await responderMenuOuAcao(integracao, sessao, mensagem);
    } else {
      throw new ErroTemporarioWhatsApp();
    }

    if (!resposta.texto) {
      await prisma.eventoWhatsAppRecebido.update({
        where: { id: evento.id },
        data: {
          estado: "PROCESSADO",
          bloqueadoAte: null,
          processadoEm: new Date(),
          erroCodigo: null,
        },
      });
      return { estado: "IGNORADO" };
    }

    const entrega = await prisma.$transaction(async (transacao) => {
      if (resposta.atualizacaoSessao && sessao) {
        const sessaoAtualizada = await transacao.sessaoWhatsApp.updateMany({
          where: { id: sessao.id, atualizadoEm: sessao.atualizadoEm },
          data: {
            etapa: resposta.atualizacaoSessao.etapa,
            dadosTemporarios: resposta.atualizacaoSessao.dados
              ? (resposta.atualizacaoSessao.dados as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            expiraEm:
              resposta.atualizacaoSessao.etapa === "FINALIZADA"
                ? agora
                : new Date(agora.getTime() + DURACAO_SESSAO_MS),
          },
        });
        if (sessaoAtualizada.count !== 1) {
          throw new ErroTemporarioWhatsApp();
        }
      }

      await transacao.eventoWhatsAppRecebido.update({
        where: { id: evento.id },
        data: {
          estado: "PROCESSADO",
          bloqueadoAte: null,
          processadoEm: new Date(),
          erroCodigo: null,
        },
      });
      await transacao.integracaoWhatsApp.update({
        where: { id: integracao.id },
        data: { ultimoFuncionamentoEm: new Date(), erroCodigo: null },
      });
      return transacao.entregaMensagemWhatsApp.create({
        data: {
          chaveIdempotencia: `resposta-evento:${evento.id}`,
          integracaoWhatsAppId: integracao.id,
          eventoWhatsAppRecebidoId: evento.id,
          numeroTelefone: mensagem.numeroTelefone,
          texto: resposta.texto,
          proximaTentativaEm: new Date(),
        },
        select: { id: true },
      });
    });
    const resultadoEntrega = await entregarMensagemWhatsApp(
      entrega.id,
      adapter,
    );
    if (resultadoEntrega === "ADIADA") throw new ErroTemporarioWhatsApp();
    return { estado: "PROCESSADO" };
  } catch (erro) {
    const erroCodigo =
      erro instanceof ErroAplicacao ? `NEGOCIO_${erro.codigo}` : "PROCESSAMENTO_TEMPORARIO";
    await prisma.eventoWhatsAppRecebido.updateMany({
      where: { id: evento.id, estado: "PROCESSANDO" },
      data: { estado: "FALHOU", bloqueadoAte: null, erroCodigo },
    });
    throw new ErroTemporarioWhatsApp();
  }
}
