import { Prisma } from "@/gerado/prisma/client";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { formatarDinheiro } from "@/compartilhado/formatacao";
import { obterPrisma } from "@/compartilhado/prisma";
import { normalizarTelefoneParaE164 } from "@/compartilhado/telefone";
import { calcularHorariosDisponiveis } from "@/modulos/agenda/consultas";
import { dataLocalDaData } from "@/modulos/agenda/regras";
import { adicionarDiasDataLocal } from "@/modulos/agenda/calendario";
import { cicloReserva } from "@/modulos/agenda/ciclo-reserva";
import type { ClienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { clienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import type { MensagemEvolutionNormalizada } from "@/modulos/integracoes/whatsapp/esquemas";
import { entregarMensagemWhatsApp } from "@/modulos/integracoes/whatsapp/entregar-mensagem";
import { calcularCombinacaoServicos } from "@/modulos/servicos";
import { obterCandidatosEquipe } from "@/modulos/equipe/consultas";
import { invalidarEsperaCron } from "@/modulos/notificacoes/espera-cron";

const DURACAO_SESSAO_MS = 30 * 60_000;
const DURACAO_BLOQUEIO_EVENTO_MS = 60_000;
const ROTULOS_ESTADO: Record<string, string> = {
  AGUARDANDO_PAGAMENTO: "aguardando pagamento",
  AGUARDANDO_CONFIRMACAO: "aguardando confirmação do profissional",
  CONFIRMADA: "confirmada",
  ALTERACAO_SOLICITADA: "alteração em análise",
};

type DadosSessao = Readonly<{
  membroEquipeId?: string | null;
  membroEquipeNome?: string;
  membroEquipeIds?: readonly string[];
  servicoIds?: readonly string[];
  horariosDisponiveis?: readonly string[];
  horariosExibidos?: readonly string[];
  inicio?: string;
  horarioSugerido?: string;
  horarioDigitado?: string;
  intervaloMinutos?: number;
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
    membroEquipeId: typeof objeto.membroEquipeId === "string" ? objeto.membroEquipeId : null,
    membroEquipeNome: typeof objeto.membroEquipeNome === "string" ? objeto.membroEquipeNome : undefined,
    membroEquipeIds: Array.isArray(objeto.membroEquipeIds) ? objeto.membroEquipeIds.filter((item): item is string => typeof item === "string") : undefined,
    servicoIds: Array.isArray(objeto.servicoIds)
      ? objeto.servicoIds.filter((item): item is string => typeof item === "string")
      : undefined,
    horariosDisponiveis: Array.isArray(objeto.horariosDisponiveis)
      ? objeto.horariosDisponiveis.filter(
          (item): item is string => typeof item === "string",
        )
      : undefined,
    horariosExibidos: Array.isArray(objeto.horariosExibidos)
      ? objeto.horariosExibidos.filter(
          (item): item is string => typeof item === "string",
        )
      : undefined,
    inicio: typeof objeto.inicio === "string" ? objeto.inicio : undefined,
    horarioSugerido:
      typeof objeto.horarioSugerido === "string" ? objeto.horarioSugerido : undefined,
    horarioDigitado:
      typeof objeto.horarioDigitado === "string" ? objeto.horarioDigitado : undefined,
    intervaloMinutos:
      typeof objeto.intervaloMinutos === "number" ? objeto.intervaloMinutos : undefined,
  };
}

function calcularIntervaloMinutos(horarios: readonly { inicio: string }[]): number {
  if (horarios.length < 2) return 30;
  let menorDelta = Infinity;
  for (let i = 1; i < horarios.length; i++) {
    const delta = Math.round(
      (new Date(horarios[i].inicio).getTime() - new Date(horarios[i - 1].inicio).getTime()) / 60_000,
    );
    if (delta > 0 && delta < menorDelta) {
      menorDelta = delta;
    }
  }
  if (menorDelta === Infinity || menorDelta <= 0) return 30;
  return menorDelta;
}

function obterMinutosDoDia(
  dataIso: string,
  fusoHorario: string,
): { minutos: number; horaFormatada: string } {
  const d = new Date(dataIso);
  const partes = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    hourCycle: "h23",
    timeZone: fusoHorario,
  }).formatToParts(d);
  const h = Number(partes.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(partes.find((p) => p.type === "minute")?.value ?? 0);
  const horaFormatada = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return { minutos: h * 60 + m, horaFormatada };
}

function extrairHorarioDigitado(
  texto: string,
): { hora: number; minuto: number } | null {
  const limpo = texto.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const ehTarde = /\b(?:tarde|noite|pm)\b/.test(limpo);

  const matchDoisPontos = /(?:^|\b)(?:as\s+|a\s+)?(\d{1,2}):(\d{2})\b/.exec(limpo);
  if (matchDoisPontos) {
    let hora = Number(matchDoisPontos[1]);
    const minuto = Number(matchDoisPontos[2]);
    if (hora < 12 && ehTarde) hora += 12;
    if (hora >= 0 && hora <= 23 && minuto >= 0 && minuto <= 59) {
      return { hora, minuto };
    }
  }

  const matchH = /(?:^|\b)(?:as\s+|a\s+)?(\d{1,2})\s*h(?:oras?)?(?:\s*(\d{2}))?\b/.exec(limpo);
  if (matchH) {
    let hora = Number(matchH[1]);
    const minuto = matchH[2] ? Number(matchH[2]) : 0;
    if (hora < 12 && ehTarde) hora += 12;
    if (hora >= 0 && hora <= 23 && minuto >= 0 && minuto <= 59) {
      return { hora, minuto };
    }
  }

  const matchHoras = /(?:^|\b)(?:as\s+|a\s+)?(\d{1,2})\s*(?:horas?|da tarde|da noite)\b/.exec(limpo);
  if (matchHoras) {
    let hora = Number(matchHoras[1]);
    if (hora < 12 && ehTarde) hora += 12;
    if (hora >= 0 && hora <= 23) {
      return { hora, minuto: 0 };
    }
  }

  const matchPuro = /^(?:as\s+|a\s+)?(\d{1,2})$/.exec(limpo);
  if (matchPuro) {
    let hora = Number(matchPuro[1]);
    if (hora < 12 && ehTarde) hora += 12;
    if (hora >= 0 && hora <= 23) {
      return { hora, minuto: 0 };
    }
  }

  return null;
}

function extrairDataDigitada(
  texto: string,
  fusoHorario: string,
): string | null {
  const limpo = texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const agora = new Date();
  const hojeLocal = dataLocalDaData(agora, fusoHorario);

  if (/^(?:para\s+|pra\s+)?(?:hoje|hj)(?:\s+.*)?$/.test(limpo)) {
    return hojeLocal;
  }

  if (/^(?:para\s+|pra\s+)?(?:amanha)(?:\s+.*)?$/.test(limpo)) {
    return adicionarDiasDataLocal(hojeLocal, 1);
  }

  // YYYY-MM-DD
  const matchIso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpo);
  if (matchIso) {
    const dataIso = `${matchIso[1]}-${matchIso[2]}-${matchIso[3]}`;
    const instante = new Date(`${dataIso}T12:00:00.000Z`);
    if (
      !Number.isNaN(instante.getTime()) &&
      instante.toISOString().slice(0, 10) === dataIso
    ) {
      return dataIso;
    }
    return null;
  }

  // DD/MM ou DD/MM/AA ou DD/MM/AAAA
  const matchData = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?/.exec(limpo);
  if (matchData) {
    const dia = matchData[1].padStart(2, "0");
    const mes = matchData[2].padStart(2, "0");
    let ano = matchData[3];
    if (!ano) {
      ano = hojeLocal.slice(0, 4);
    } else if (ano.length === 2) {
      ano = `20${ano}`;
    }
    const dataIso = `${ano}-${mes}-${dia}`;
    const instante = new Date(`${dataIso}T12:00:00.000Z`);
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(dataIso) &&
      !Number.isNaN(instante.getTime()) &&
      instante.toISOString().slice(0, 10) === dataIso
    ) {
      return dataIso;
    }
  }

  return null;
}

function codigoRecebido(texto: string): string | null {
  const resultado = /\bAGENDAJA\s+([A-Za-z0-9_-]{8,64})(?![A-Za-z0-9_-])/i.exec(texto.trim());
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
    hour12: false,
    hourCycle: "h23",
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

function resolverHorarioEscolhido(
  textoEntrada: string,
  perfil: { fusoHorario: string },
  dados: DadosSessao,
  servicoIds: readonly string[],
): RespostaBot {
  const todosHorarios = dados.horariosDisponiveis ?? [];
  const exibidos = dados.horariosExibidos?.length ? dados.horariosExibidos : todosHorarios;
  const intervalo = dados.intervaloMinutos ?? 30;

  if (/^\d+$/.test(textoEntrada)) {
    const indice = Number(textoEntrada) - 1;
    if (indice >= 0 && indice < exibidos.length) {
      const inicio = exibidos[indice];
      return respostaBot(
        `Horário escolhido: ${dataHoraLocal(new Date(inicio), perfil.fusoHorario)}.\nPara solicitar o agendamento, informe seu nome completo.\nMENU — recomeçar | SAIR — encerrar`,
        "SOLICITANDO_NOME",
        { ...dados, servicoIds, inicio },
      );
    }
  }

  const horarioDigitado = extrairHorarioDigitado(textoEntrada);
  if (!horarioDigitado || todosHorarios.length === 0) {
    return {
      texto: "Envie um dos números de horário exibidos na lista (ex.: 1) ou digite o horário desejado (ex.: 14:00 ou 17h). Para recomeçar, envie MENU.",
    };
  }

  const slotsComMinutos = todosHorarios.map((iso) => {
    const { minutos, horaFormatada } = obterMinutosDoDia(iso, perfil.fusoHorario);
    return { iso, minutos, horaFormatada };
  });

  let targetHora = horarioDigitado.hora;
  const targetMinuto = horarioDigitado.minuto;

  if (targetHora < 12) {
    const minutosManha = targetHora * 60 + targetMinuto;
    const minutosTarde = (targetHora + 12) * 60 + targetMinuto;
    const temPertoManha = slotsComMinutos.some((s) => Math.abs(s.minutos - minutosManha) <= 60);
    const temPertoTarde = slotsComMinutos.some((s) => Math.abs(s.minutos - minutosTarde) <= 60);
    if (!temPertoManha && temPertoTarde) {
      targetHora += 12;
    }
  }

  const targetMinutos = targetHora * 60 + targetMinuto;
  const horaFormatadaDigitada = `${String(targetHora).padStart(2, "0")}:${String(targetMinuto).padStart(2, "0")}`;

  const slotExato = slotsComMinutos.find((s) => s.minutos === targetMinutos);
  if (slotExato) {
    return respostaBot(
      `Horário escolhido: ${dataHoraLocal(new Date(slotExato.iso), perfil.fusoHorario)}.\nPara solicitar o agendamento, informe seu nome completo.\nMENU — recomeçar | SAIR — encerrar`,
      "SOLICITANDO_NOME",
      { ...dados, servicoIds, inicio: slotExato.iso },
    );
  }

  let maisProximo = slotsComMinutos[0];
  let menorDiff = Math.abs(maisProximo.minutos - targetMinutos);
  for (let i = 1; i < slotsComMinutos.length; i++) {
    const diff = Math.abs(slotsComMinutos[i].minutos - targetMinutos);
    if (diff < menorDiff) {
      menorDiff = diff;
      maisProximo = slotsComMinutos[i];
    }
  }

  if (menorDiff > 120) {
    return {
      texto: [
        `Não encontramos horários disponíveis próximos às ${horaFormatadaDigitada} nessa data.`,
        `💡 Nossos atendimentos iniciam de ${intervalo} em ${intervalo} minutos.`,
        "Por favor, envie um número da lista ou digite outro horário (ex.: 14:00 ou 17h). Para recomeçar, envie MENU.",
      ].join("\n"),
    };
  }

  const mensagemArredondamento = [
    `Arredondei para as ${maisProximo.horaFormatada} porque não temos horário disponível às ${horaFormatadaDigitada} (nossos atendimentos iniciam de ${intervalo} em ${intervalo} minutos).`,
    "",
    `Esse horário às ${maisProximo.horaFormatada} fica bom para você?`,
    "Envie *SIM* para confirmar ou digite outro horário desejado.",
    "Para escolher outra data, envie MENU e recomece.",
  ].join("\n");

  return respostaBot(
    mensagemArredondamento,
    "CONFIRMANDO_ARREDONDAMENTO",
    {
      ...dados,
      servicoIds,
      horariosDisponiveis: dados.horariosDisponiveis,
      horariosExibidos: dados.horariosExibidos,
      intervaloMinutos: intervalo,
      horarioSugerido: maisProximo.iso,
      horarioDigitado: horaFormatadaDigitada,
    },
  );
}

const PERGUNTA_DATA = "Para qual dia você deseja agendar? Digite *HOJE*, *AMANHÃ* ou envie a data (ex.: 25/09 ou 25/09/2026). Para trocar de profissional, envie PROFISSIONAL. Para voltar ao início, envie MENU.";

async function perguntarProfissional(perfilProfissionalId: string, servicoIds: readonly string[]): Promise<RespostaBot> {
  const candidatos = await obterCandidatosEquipe(await obterPrisma(), perfilProfissionalId, servicoIds);
  if (candidatos.length === 1 && candidatos[0] === null) {
    return respostaBot(PERGUNTA_DATA, "ESCOLHENDO_DATA", { servicoIds });
  }
  const membros = candidatos.filter((membro) => membro !== null);
  if (!membros.length) return respostaBot("Nenhum profissional está disponível para essa combinação de serviços. Envie 1 para escolher outros serviços ou MENU para voltar ao início.", "MENU_PRINCIPAL", null);
  return respostaBot([
    "Com quem você quer agendar? Envie o número ou o nome do profissional:",
    "1 — Sem preferência (qualquer profissional disponível)",
    ...membros.map((membro, indice) => `${indice + 2} — ${membro.nome}`),
    "", "MENU — recomeçar | SAIR — encerrar",
  ].join("\n"), "ESCOLHENDO_PROFISSIONAL", { servicoIds, membroEquipeIds: membros.map(({ id }) => id) });
}

async function responderMenuOuAcao(
  integracao: IntegracaoDoWebhook,
  sessao: { etapa: string; dadosTemporarios: Prisma.JsonValue | null },
  mensagem: MensagemEvolutionNormalizada,
): Promise<RespostaBot> {
  const prisma = await obterPrisma();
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

  if (["PROFISSIONAL", "TROCAR PROFISSIONAL"].includes(comando) && dados.servicoIds?.length && sessao.etapa !== "ESCOLHENDO_SERVICOS") {
    return perguntarProfissional(perfil.id, dados.servicoIds);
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
              `• ${dataHoraLocal(reserva.inicio, perfil.fusoHorario)} — ${reserva.servicos.map(({ nome }) => nome).join(", ")}${reserva.membroEquipeNome ? ` — Profissional: ${reserva.membroEquipeNome}` : ""} — ${ROTULOS_ESTADO[reserva.estado] ?? reserva.estado}`,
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
    return perguntarProfissional(perfil.id, servicoIds);
  }

  if (sessao.etapa === "ESCOLHENDO_PROFISSIONAL") {
    if (!dados.servicoIds?.length) return respostaBot("Sessão expirada. Envie MENU para recomeçar.", "MENU_PRINCIPAL", null);
    const candidatos = await obterCandidatosEquipe(prisma, perfil.id, dados.servicoIds);
    const membros = candidatos.filter((membro) => membro !== null);
    const semPreferencia = ["1", "SEM PREFERENCIA", "QUALQUER", "TANTO FAZ"].includes(comando);
    if (semPreferencia) {
      if (!membros.length && !candidatos.some((membro) => membro === null)) return perguntarProfissional(perfil.id, dados.servicoIds);
      return respostaBot(`Sem preferência: vamos reservar com um profissional disponível.\n\n${PERGUNTA_DATA}`, "ESCOLHENDO_DATA", { servicoIds: dados.servicoIds, membroEquipeId: null });
    }
    const indice = /^\d+$/.test(comando) ? Number(comando) - 2 : -1;
    const id = dados.membroEquipeIds?.[indice];
    const correspondentes = membros.filter((membro) => id ? membro.id === id : membro.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase() === comando);
    const escolhido = correspondentes.length === 1 ? correspondentes[0] : null;
    if (!escolhido) return { texto: "Escolha um número da lista ou o nome completo do profissional. Para atualizar as opções, envie PROFISSIONAL. Para agendar sem preferência, envie 1." };
    return respostaBot(`Profissional escolhido: ${escolhido.nome}.\n\n${PERGUNTA_DATA}`, "ESCOLHENDO_DATA", { servicoIds: dados.servicoIds, membroEquipeId: escolhido.id, membroEquipeNome: escolhido.nome });
  }

  if (sessao.etapa === "ESCOLHENDO_DATA") {
    if (!dados.servicoIds?.length) {
      return { texto: "Informe uma data válida como 20/09/26 ou 20/09/2026. Envie MENU para recomeçar." };
    }

    const data = extrairDataDigitada(mensagem.texto, perfil.fusoHorario);
    if (!data) {
      return { texto: "Informe uma data válida como 20/09/26 ou 20/09/2026. Envie MENU para recomeçar." };
    }

    let horarios;
    try {
      horarios = await calcularHorariosDisponiveis(perfil.slug, dados.servicoIds, data, null, dados.membroEquipeId ?? null);
    } catch (erro) {
      if (!(erro instanceof ErroAplicacao)) throw erro;
      return respostaBot(`${erro.message}\nEnvie PROFISSIONAL para escolher novamente ou MENU para recomeçar.`, "ESCOLHENDO_DATA", { servicoIds: dados.servicoIds, membroEquipeId: dados.membroEquipeId, membroEquipeNome: dados.membroEquipeNome });
    }

    const agora = new Date();
    const hojeLocal = dataLocalDaData(agora, perfil.fusoHorario);

    if (horarios.length === 0) {
      if (data === hojeLocal) {
        const amanha = adicionarDiasDataLocal(hojeLocal, 1);
        const [anoAmanha, mesAmanha, diaAmanha] = amanha.split("-");
        const dataAmanhaFormatada = `${diaAmanha}/${mesAmanha}`;
        return {
          texto: [
            `Não há mais horários disponíveis para hoje${dados.membroEquipeNome ? ` com ${dados.membroEquipeNome}` : ""}.`,
            `Que tal agendar para amanhã (${dataAmanhaFormatada})?`,
            "",
            `Envie *AMANHÃ* para ver os horários de amanhã ou informe outra data (ex.: ${dataAmanhaFormatada}/${anoAmanha}). Para trocar de profissional, envie PROFISSIONAL. Para voltar ao início, envie MENU.`,
          ].join("\n"),
        };
      }
      return { texto: `Não há horários livres nessa data${dados.membroEquipeNome ? ` com ${dados.membroEquipeNome}` : ""}. Envie outra data, PROFISSIONAL para trocar de profissional ou MENU para voltar ao início.` };
    }

    const intervalo = calcularIntervaloMinutos(horarios);
    const exibidos = horarios.slice(0, 16);

    const horarioJunto = extrairHorarioDigitado(mensagem.texto);
    if (horarioJunto) {
      const sessaoAtualizada: DadosSessao = {
        ...dados,
        servicoIds: dados.servicoIds,
        horariosDisponiveis: horarios.map(({ inicio }) => inicio),
        horariosExibidos: exibidos.map(({ inicio }) => inicio),
        intervaloMinutos: intervalo,
      };
      return resolverHorarioEscolhido(
        mensagem.texto,
        perfil,
        sessaoAtualizada,
        dados.servicoIds,
      );
    }

    return respostaBot(
      [
        "Escolha um dos horários disponíveis:",
        dados.membroEquipeNome ? `Profissional: ${dados.membroEquipeNome}` : "",
        ...exibidos.map(
          ({ inicio }, indice) =>
            `${indice + 1} — ${dataHoraLocal(new Date(inicio), perfil.fusoHorario)}`,
        ),
        "",
        `💡 Nossos atendimentos iniciam de ${intervalo} em ${intervalo} minutos.`,
        "Envie o número do horário desejado (ex.: 1) ou digite diretamente o horário (ex.: 14:00 ou 17h).",
        "Para trocar de profissional, envie PROFISSIONAL. Para escolher outra data, envie MENU e recomece.",
      ].join("\n"),
      "ESCOLHENDO_HORARIO",
      {
        ...dados,
        servicoIds: dados.servicoIds,
        horariosDisponiveis: horarios.map(({ inicio }) => inicio),
        horariosExibidos: exibidos.map(({ inicio }) => inicio),
        intervaloMinutos: intervalo,
      },
    );
  }

  if (sessao.etapa === "ESCOLHENDO_HORARIO") {
    if (!dados.servicoIds) {
      return { texto: "Sessão expirada. Envie MENU para recomeçar." };
    }
    return resolverHorarioEscolhido(
      mensagem.texto.trim(),
      perfil,
      dados,
      dados.servicoIds,
    );
  }

  if (sessao.etapa === "CONFIRMANDO_ARREDONDAMENTO") {
    if (!dados.servicoIds || !dados.horarioSugerido) {
      return { texto: "Sessão expirada. Envie MENU para recomeçar." };
    }

    const textoEntrada = mensagem.texto.trim();
    const textoLimpo = textoEntrada
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    const ehConfirmacao =
      /^(?:sim|s|ok|confirmar?|confirmo|pode ser|beleza|fechado|perfeito|quero|bom|ta bom|t[aá] bom|sim por favor|satisfeito)$/i.test(
        textoLimpo,
      );

    if (ehConfirmacao) {
      const inicio = dados.horarioSugerido;
      return respostaBot(
        `Horário confirmado: ${dataHoraLocal(new Date(inicio), perfil.fusoHorario)}.\nPara solicitar o agendamento, informe seu nome completo.\nMENU — recomeçar | SAIR — encerrar`,
        "SOLICITANDO_NOME",
        { ...dados, servicoIds: dados.servicoIds, inicio },
      );
    }

    const ehRejeicao = /^(?:nao|n|outro|trocar|nao quero|nao gostei)$/i.test(
      textoLimpo,
    );
    const todosHorarios = dados.horariosDisponiveis ?? [];
    const exibidos = dados.horariosExibidos?.length
      ? dados.horariosExibidos
      : todosHorarios;

    if (ehRejeicao) {
      return respostaBot(
        [
          "Sem problemas! Por favor, digite outro horário de sua preferência (ex.: 14:00 ou 17h) ou escolha um número da lista:",
          "",
          ...exibidos.slice(0, 8).map(
            (inicio, idx) =>
              `${idx + 1} — ${dataHoraLocal(new Date(inicio), perfil.fusoHorario)}`,
          ),
          "",
          "Para recomeçar, envie MENU.",
        ].join("\n"),
        "ESCOLHENDO_HORARIO",
        {
          ...dados,
          servicoIds: dados.servicoIds,
          horariosDisponiveis: dados.horariosDisponiveis,
          horariosExibidos: dados.horariosExibidos,
          intervaloMinutos: dados.intervaloMinutos,
        },
      );
    }

    const horarioDigitado = extrairHorarioDigitado(textoEntrada);
    const ehNumero = /^\d+$/.test(textoEntrada);

    if (ehNumero || horarioDigitado) {
      return resolverHorarioEscolhido(
        textoEntrada,
        perfil,
        dados,
        dados.servicoIds,
      );
    }

    const horaSugeridaFormatada = obterMinutosDoDia(
      dados.horarioSugerido,
      perfil.fusoHorario,
    ).horaFormatada;

    return {
      texto: `Envie *SIM* para confirmar às ${horaSugeridaFormatada} ou digite outro horário desejado (ex.: 14:00 ou 17h). Para recomeçar, envie MENU.`,
    };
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
          membroEquipeId: dados.membroEquipeId ?? null,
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
              reserva.membroEquipe ? `Profissional: ${reserva.membroEquipe.nome}.` : "",
              `Total dos serviços: ${formatarDinheiro(reserva.precoTotalCentavos)}.`,
              `Valor a pagar agora: ${formatarDinheiro(reserva.valorAntecipadoCentavos)}.`,
              "",
              reserva.instrucoesCobrancaExterna || "Peça ao profissional as instruções para realizar o pagamento.",
              reserva.expiraEm ? `Prazo para informar o pagamento: ${dataHoraLocal(new Date(reserva.expiraEm), perfil.fusoHorario)}.` : "",
              "",
              "Depois de pagar, envie PAGUEI nesta conversa. O profissional ainda precisa conferir e confirmar a reserva.",
              "Para consultar suas reservas, envie RESERVAS.",
            ].filter(Boolean).join("\n")
          : `Solicitação recebida para ${dataHoraLocal(new Date(reserva.inicio), perfil.fusoHorario)}!${reserva.membroEquipe ? `\nProfissional: ${reserva.membroEquipe.nome}.` : ""} Aguarde a confirmação do profissional.\nPara acompanhar, envie RESERVAS.`,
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
  const prisma = await obterPrisma();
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
  adapter: Pick<ClienteEvolution, "enviarTexto"> = clienteEvolution,
): Promise<ResultadoProcessamentoWhatsApp> {
  if (
    mensagem.instancia !== integracao.nomeInstancia ||
    !integracao.botAtivo ||
    integracao.estado !== "CONECTADA"
  ) {
    return { estado: "IGNORADO" };
  }

  const prisma = await obterPrisma();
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
    if (!ativa || ativacaoValida) {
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
    await invalidarEsperaCron();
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
