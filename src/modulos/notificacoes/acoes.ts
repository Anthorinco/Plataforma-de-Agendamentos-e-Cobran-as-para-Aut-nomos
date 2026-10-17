"use server";

import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { registrarTentativaPublica } from "@/compartilhado/limite-publico";
import { obterPrisma } from "@/compartilhado/prisma";
import { normalizarTelefoneParaE164 } from "@/compartilhado/telefone";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import type {
  AtalhoWhatsappDTO,
  ObterAtalhoWhatsappInput,
} from "@/modulos/notificacoes/contratos";
import { obterAtalhoWhatsappSchema } from "@/modulos/notificacoes/esquemas";

export async function obterAtalhoWhatsappAction(
  input: ObterAtalhoWhatsappInput,
): Promise<ResultadoAction<AtalhoWhatsappDTO>> {
  return executarComValidacao(
    obterAtalhoWhatsappSchema,
    input,
    async (dados) => {
      const prisma = await obterPrisma();
      let telefone: string;
      let mensagem: string;
      if (dados.origem === "CLIENTE") {
        await registrarTentativaPublica("OBTER_ATALHO_WHATSAPP", 30, 15);
        const reserva = await prisma.reserva.findUnique({
          where: { tokenPublico: dados.tokenReserva },
          include: {
            perfilProfissional: {
              include: { integracaoWhatsApp: true },
            },
          },
        });
        if (!reserva) {
          throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
        }
        const integracao = reserva.perfilProfissional.integracaoWhatsApp;
        const botConectado =
          integracao?.estado === "CONECTADA" &&
          integracao.botAtivo &&
          Boolean(integracao.numeroConectado);

        telefone = botConectado
          ? integracao.numeroConectado!
          : reserva.perfilProfissional.telefoneWhatsapp;

        const saudacao = `Olá, ${reserva.perfilProfissional.nomePublico}. Quero falar sobre minha reserva de ${reserva.inicio.toLocaleString("pt-BR", { timeZone: reserva.perfilProfissional.fusoHorario, hour12: false, hourCycle: "h23" })}.`;

        mensagem =
          botConectado && integracao.codigoAtivacaoPublico
            ? `AGENDAJA ${integracao.codigoAtivacaoPublico} (Necessário enviar essa mensagem para ativar o bot de atendimento)\n${saudacao}`
            : saudacao;
      } else {
        const perfil = await exigirPerfilProfissional(false);
        const reserva = await prisma.reserva.findFirst({
          where: { id: dados.reservaId, perfilProfissionalId: perfil.id },
        });
        if (!reserva) {
          throw new ErroAplicacao("NAO_ENCONTRADO", "A reserva não foi encontrada.");
        }
        telefone = reserva.clienteTelefoneWhatsapp;
        mensagem = `Olá, ${reserva.clienteNome}. Quero falar sobre sua reserva de ${reserva.inicio.toLocaleString("pt-BR", { timeZone: perfil.fusoHorario, hour12: false, hourCycle: "h23" })}.`;
      }
      const numero = normalizarTelefoneParaE164(telefone);
      return {
        url: `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`,
        telefone,
        mensagem,
      };
    },
  );
}
