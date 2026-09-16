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
const ROTULOS_ESTADO: Record<string, string> = {
  AGUARDANDO_PAGAMENTO: "aguardando pagamento",
  AGUARDANDO_CONFIRMACAO: "aguardando confirmação do profissional",
  CONFIRMADA: "confirmada",
  ALTERACAO_SOLICITADA: "alteração em análise",
};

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
    "Como posso ajudar? Envie o número da opção:",
    "1 — agendar um horário",
    "2 — consultar suas próximas reservas",
    "3 — informar que realizou o pagamento",
    "",
    "A qualquer momento, envie MENU para ver as opções ou SAIR para encerrar.",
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

  const comando = mensagem.texto.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const dados = dadosDaSessao(sessao.dadosTemporarios);
  if (["SAIR", "FECHAR", "TCHAU", "FINALIZAR", "ENCERRAR"].includes(comando)) {
    return respostaBot(
      "Atendimento encerrado. Quando precisar, envie MENU para começar de novo.",
      "FINALIZADA",
      null,
    );
  }

  if (["MENU", "INICIO", "VOLTAR", "CANCELAR", "0"].includes(comando)) {
    return respostaBot(
      (comando === "CANCELAR" ? "Etapa interrompida. Nenhuma reserva existente foi cancelada.\n\n" : "") + menu(perfil.nomePublico),
      "MENU_PRINCIPAL", null,
    );
  }

  if (
    sessao.etapa === "MENU_PRINCIPAL" ||
    ["RESERVAS", "CONSULTAR", "MINHAS RESERVAS", "PAGUEI", "PAGAMENTO"].includes(comando)
  ) {
    if (["1", "AGENDAR", "SERVICOS"].includes(comando)) {
      const servicos = await prisma.servico.findMany({
        where: { perfilProfissionalId: perfil.id, ativo: true },
        orderBy: { criadoEm: "asc" },
        take: 20,
      });
      if (servicos.length === 0) {
        return { texto: "Não há serviços disponíveis no momento. Envie MENU para ver as outras opções." };
      }
      return respostaBot(
        [
          "Qual serviço você deseja? Envie o número exibido na lista:",
          "",
          ...servicos.map(
            (servico, indice) =>
              `${indice + 1} — ${servico.nome} (${formatarDinheiro(servico.precoCentavos)})`,
          ),
          "",
          "Para combinar serviços, envie os números separados por vírgula (ex.: 1,2).",
          "MENU — voltar | SAIR — encerrar",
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
          OR: [
            { estado: { not: "AGUARDANDO_PAGAMENTO" } },
            { expiraEm: { gt: new Date() } },
          ],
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
        return { texto: "Você não possui reservas futuras neste perfil. Para agendar, envie MENU e escolha 1." };
      }
      return {
        texto: [
          "Suas próximas reservas:",
          ...reservas.map(
            (reserva) =>
              `• ${dataHoraLocal(reserva.inicio, perfil.fusoHorario)} — ${reserva.servicos.map(({ nome }) => nome).join(", ")} — ${ROTULOS_ESTADO[reserva.estado] ?? reserva.estado}`,
          ),
          "",
          "Para agendar outro horário, envie MENU. Se já pagou uma pré-reserva, envie PAGUEI.",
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
        return { texto: "Não há pagamento pendente para este número neste perfil. Envie RESERVAS para consultar suas reservas ou MENU para agendar." };
      }
      await cicloReserva.informarPagamento({
        dados: { tokenReserva: reserva.tokenPublico },
        origem: "WHATSAPP",
        correlacaoId: correlacaoDaMensagem(integracao, mensagem),
      });
      return {
        texto:
          "Recebemos seu aviso de pagamento. O profissional ainda precisa conferir e confirmar a reserva. Para acompanhar, envie RESERVAS.",
      };
    }


    // Textos livres continuam sem resposta para evitar eco em conversas humanas.
    return { texto: /^\d+$/.test(comando) ? "Opção inválida. Envie 1, 2 ou 3. Para ver o menu, envie MENU." : "" };
  }

  if (sessao.etapa === "ESCOLHENDO_SERVICOS") {
    const indices = [...new Set(
      mensagem.texto.split(",").map((item) => /^\d+$/.test(item.trim()) ? Number(item.trim()) - 1 : NaN),
    )];
    const catalogo = dados.servicoIds ?? [];
    if (
      indices.length === 0 ||
      indices.length > 20 ||
      indices.some((indice) => !Number.isInteger(indice) || indice < 0 || indice >= catalogo.length)
    ) {
      return { texto: "Escolha usando os números exibidos na lista. Para combinar, use vírgula (ex.: 1,2). Para recomeçar, envie MENU." };
    }
    const servicoIds = indices.map((indice) => catalogo[indice]);
    const servicos = await prisma.servico.findMany({
      where: { id: { in: servicoIds }, perfilProfissionalId: perfil.id, ativo: true },
    });
    if (servicos.length !== servicoIds.length) {
      return respostaBot("Um dos serviços não está mais disponível. Envie 1 para ver a lista atualizada.", "MENU_PRINCIPAL", null);
    }
    try {
      calcularCombinacaoServicos(servicos);
    } catch {
      return {
        texto:
          "Esses serviços não podem ser combinados no mesmo agendamento. Envie outros números da lista que tenham o mesmo local de atendimento ou MENU para recomeçar.",
      };
    }
    return respostaBot(
      "Para qual dia você deseja agendar? Envie a data como 20/09/26 ou 20/09/2026. Para voltar ao início, envie MENU.",
      "ESCOLHENDO_DATA",
      { servicoIds },
    );
  }

  if (sessao.etapa === "ESCOLHENDO_DATA") {
    const data = mensagem.texto.trim().replace(
      /^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/,
      (_texto, dia: string, mes: string, ano: string) =>
        `${ano.length === 2 ? `20${ano}` : ano}-${mes}-${dia}`,
    );
    const instante = new Date(`${data}T12:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(instante.getTime()) || instante.toISOString().slice(0, 10) !== data || !dados.servicoIds?.length) {
      return { texto: "Informe uma data válida como 20/09/26 ou 20/09/2026. Envie MENU para recomeçar." };
    }
    const horarios = await calcularHorariosDisponiveis(
      perfil.slug,
      dados.servicoIds,
      data,
    );
    const exibidos = horarios.slice(0, 8);
    if (exibidos.length === 0) {
      return { texto: "Não há horários livres nessa data. Envie outra data como 20/09/26 ou 20/09/2026, ou MENU para voltar ao início." };
    }
    return respostaBot(
      [
        "Escolha um dos horários disponíveis:",
        ...exibidos.map(
          ({ inicio }, indice) =>
            `${indice + 1} — ${dataHoraLocal(new Date(inicio), perfil.fusoHorario)}`,
        ),
        "",
        "Envie o número do horário desejado. Para escolher outra data, envie MENU e recomece.",
      ].join("\n"),
      "ESCOLHENDO_HORARIO",
      {
        servicoIds: dados.servicoIds,
        horariosDisponiveis: exibidos.map(({ inicio }) => inicio),
      },
    );
  }

  if (sessao.etapa === "ESCOLHENDO_HORARIO") {
    const indice = /^\d+$/.test(mensagem.texto.trim()) ? Number(mensagem.texto.trim()) - 1 : NaN;
    const inicio = dados.horariosDisponiveis?.[indice];
    if (!inicio || !dados.servicoIds) {
      return { texto: "Envie um dos números de horário exibidos na lista. Para recomeçar, envie MENU." };
    }
    return respostaBot(
      `Horário escolhido: ${dataHoraLocal(new Date(inicio), perfil.fusoHorario)}.\nPara solicitar o agendamento, informe seu nome completo.\nMENU — recomeçar | SAIR — encerrar`,
      "SOLICITANDO_NOME",
      { servicoIds: dados.servicoIds, inicio },
    );
  }

  if (sessao.etapa === "SOLICITANDO_NOME") {
    const nome = mensagem.texto.trim();
    if (nome.length < 2 || nome.length > 120 || !dados.inicio || !dados.servicoIds) {
      return { texto: "Por favor, informe seu nome completo para prosseguir (entre 2 e 120 caracteres)." };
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
          ? [
              `Pré-reserva criada para ${dataHoraLocal(new Date(reserva.inicio), perfil.fusoHorario)}.`,
              `Total dos serviços: ${formatarDinheiro(reserva.precoTotalCentavos)}.`,
              `Valor a pagar agora: ${formatarDinheiro(reserva.valorAntecipadoCentavos)}.`,
              "",
              reserva.instrucoesCobrancaExterna || "Peça ao profissional as instruções para realizar o pagamento.",
              reserva.expiraEm ? `Prazo para informar o pagamento: ${dataHoraLocal(new Date(reserva.expiraEm), perfil.fusoHorario)}.` : "",
              "",
              "Depois de pagar, envie PAGUEI nesta conversa. O profissional ainda precisa conferir e confirmar a reserva.",
              "Para consultar suas reservas, envie RESERVAS.",
            ].filter(Boolean).join("\n")
          : `Solicitação recebida para ${dataHoraLocal(new Date(reserva.inicio), perfil.fusoHorario)}! Aguarde a confirmação do profissional.\nPara acompanhar, envie RESERVAS.`,
        "FINALIZADA",
        null,
      );
    } catch (erro) {
      if (erro instanceof ErroAplicacao) {
        return respostaBot(
          `${erro.message} Envie 1 para recomeçar o agendamento e escolher outro horário.`,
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
  const comandoTexto = mensagem.texto.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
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
