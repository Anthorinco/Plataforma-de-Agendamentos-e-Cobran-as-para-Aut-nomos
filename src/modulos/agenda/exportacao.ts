import "server-only";

import { obterPrisma } from "@/compartilhado/prisma";
import { obterIntervaloMesNoFuso } from "@/modulos/agenda/calendario";

function celulaCsv(valor: string): string {
  const seguro = /^\s*[=+\-@|]/.test(valor) ? `'${valor}` : valor;
  return `"${seguro.replaceAll('"', '""')}"`;
}

const regraCobranca = {
  PRESENCIAL: "No atendimento",
  SINAL: "Sinal e restante no atendimento",
  INTEGRAL_ANTECIPADO: "Antecipado",
} as const;

export async function exportarAtendimentosCsv(perfil: { id: string; fusoHorario: string }, mes: string): Promise<string> {
  const intervalo = obterIntervaloMesNoFuso(mes, perfil.fusoHorario);
  const reservas = await (await obterPrisma()).reserva.findMany({
    where: { perfilProfissionalId: perfil.id, inicio: { gte: intervalo.inicio, lt: intervalo.fim } },
    orderBy: { inicio: "asc" },
    select: { inicio: true, membroEquipeNome: true, clienteNome: true, clienteTelefoneWhatsapp: true, precoTotalCentavos: true, estado: true, servicos: { orderBy: { ordem: "asc" }, select: { nome: true, regraCobranca: true } } },
  });
  const data = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: perfil.fusoHorario });
  const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false, hourCycle: "h23", timeZone: perfil.fusoHorario });
  const linhas = [["Data", "Horário", "Cliente", "Telefone", "Serviço", "Preço (R$)", "Forma de Pagamento Prevista", "Estado", "Profissional"]];
  for (const reserva of reservas) {
    linhas.push([
      data.format(reserva.inicio), hora.format(reserva.inicio), reserva.clienteNome,
      reserva.clienteTelefoneWhatsapp, reserva.servicos.map(({ nome }) => nome).join(", "),
      (reserva.precoTotalCentavos / 100).toFixed(2).replace(".", ","),
      [...new Set(reserva.servicos.map(({ regraCobranca: regra }) => regraCobranca[regra]))].join("; "),
      reserva.estado,
      reserva.membroEquipeNome ?? "",
    ]);
  }
  return `\uFEFF${linhas.map((linha) => linha.map(celulaCsv).join(";")).join("\r\n")}\r\n`;
}
