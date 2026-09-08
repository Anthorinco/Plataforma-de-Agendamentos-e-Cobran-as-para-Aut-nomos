"use server";

import { createHash, randomBytes, randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirPerfilProfissional } from "@/compartilhado/acesso-profissional";
import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { obterPrisma } from "@/compartilhado/prisma";
import { executarComValidacao } from "@/compartilhado/validacao-action";
import {
  clienteEvolution,
  ErroEvolution,
} from "@/modulos/integracoes/whatsapp/cliente-evolution";
import {
  botWhatsAppEstaHabilitado,
  carregarConfiguracaoEvolution,
} from "@/modulos/integracoes/whatsapp/configuracao";

export type EstadoConexaoWhatsApp =
  | "DESCONECTADA"
  | "AGUARDANDO_QR"
  | "CONECTADA"
  | "ERRO";

export type StatusWhatsAppDTO = Readonly<{
  estado: EstadoConexaoWhatsApp;
  botAtivo: boolean;
  numeroMascarado: string | null;
  ultimaVerificacaoEm: string | null;
  riscoNumeroPessoalAceitoEm: string | null;
  erroCodigo: string | null;
}>;

export type IniciarConexaoWhatsAppInput = Readonly<{
  aceitouRiscosNumeroPessoal: boolean;
}>;

export type QRCodeConexaoWhatsAppDTO = Readonly<{
  estado: EstadoConexaoWhatsApp;
  qrCodeDataUrl: string;
  expiraEm: string;
}>;

export type AlterarBotWhatsAppInput = Readonly<{
  ativo: boolean;
}>;

const esquemaIniciarConexao = z.strictObject({
  aceitouRiscosNumeroPessoal: z.literal(true, {
    error: "Leia e aceite o aviso antes de conectar.",
  }),
});

const esquemaAlterarBot = z.strictObject({ ativo: z.boolean() });

function hashSegredo(segredo: string): string {
  return createHash("sha256").update(segredo).digest("hex");
}

function mascararNumero(numero: string | null): string | null {
  if (!numero) return null;
  const limpo = numero.replace(/\D/g, "");
  if (limpo.length === 12 || limpo.length === 13) {
    const ddd = limpo.slice(2, 4);
    const final = limpo.slice(-4);
    return `+55 (${ddd}) •••••-${final}`;
  }
  if (limpo.length === 10 || limpo.length === 11) {
    const ddd = limpo.slice(0, 2);
    const final = limpo.slice(-4);
    return `(${ddd}) •••••-${final}`;
  }
  if (limpo.length < 4) return "••••";
  return `••••••${limpo.slice(-4)}`;
}

function paraStatus(integracao: {
  estado: EstadoConexaoWhatsApp;
  botAtivo: boolean;
  numeroConectado: string | null;
  ultimaVerificacaoEm: Date | null;
  riscoNumeroPessoalAceitoEm: Date | null;
  erroCodigo: string | null;
} | null): StatusWhatsAppDTO {
  if (!integracao) {
    return {
      estado: "DESCONECTADA",
      botAtivo: false,
      numeroMascarado: null,
      ultimaVerificacaoEm: null,
      riscoNumeroPessoalAceitoEm: null,
      erroCodigo: null,
    };
  }
  return {
    estado: integracao.estado,
    botAtivo: integracao.botAtivo,
    numeroMascarado: mascararNumero(integracao.numeroConectado),
    ultimaVerificacaoEm: integracao.ultimaVerificacaoEm?.toISOString() ?? null,
    riscoNumeroPessoalAceitoEm:
      integracao.riscoNumeroPessoalAceitoEm?.toISOString() ?? null,
    erroCodigo: integracao.erroCodigo,
  };
}

function codigoErroEvolution(erro: unknown): string {
  return erro instanceof ErroEvolution ? erro.codigo : "EVOLUTION_FALHA";
}

function falhaIntegracao(): never {
  throw new ErroAplicacao(
    "INTEGRACAO_INDISPONIVEL",
    "O serviço de conexão com o WhatsApp está temporariamente indisponível. Por favor, tente novamente em instantes.",
  );
}

export async function obterStatusWhatsAppAction(): Promise<
  ResultadoAction<StatusWhatsAppDTO>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(false);
    const integracao = await obterPrisma().integracaoWhatsApp.findUnique({
      where: { perfilProfissionalId: perfil.id },
    });
    return paraStatus(integracao);
  });
}

export async function iniciarConexaoWhatsAppAction(
  input: IniciarConexaoWhatsAppInput,
): Promise<ResultadoAction<QRCodeConexaoWhatsAppDTO>> {
  return executarComValidacao(esquemaIniciarConexao, input, async () => {
    const perfil = await exigirPerfilProfissional(true);
    const configuracao = carregarConfiguracaoEvolution();
    const prisma = obterPrisma();
    const segredoWebhook = randomBytes(32).toString("base64url");
    const agora = new Date();

    const integracao = await prisma.$transaction(
      async (transacao) => {
        const existente = await transacao.integracaoWhatsApp.findUnique({
          where: { perfilProfissionalId: perfil.id },
        });
        if (existente?.estado === "CONECTADA") {
          throw new ErroAplicacao(
            "CONFLITO",
            "Já existe um WhatsApp conectado a este perfil profissional.",
          );
        }

        if (!existente) {
          const total = await transacao.integracaoWhatsApp.count();
          if (total >= configuracao.maximoInstancias) {
            throw new ErroAplicacao(
              "LIMITE_EXCEDIDO",
              "O limite de conexões simultâneas do WhatsApp foi atingido. Tente novamente mais tarde.",
            );
          }
        }

        return transacao.integracaoWhatsApp.upsert({
          where: { perfilProfissionalId: perfil.id },
          update: {
            codigoAtivacaoPublico: randomBytes(12).toString("base64url"),
            segredoWebhookHash: hashSegredo(segredoWebhook),
            estado: "AGUARDANDO_QR",
            botAtivo: false,
            erroCodigo: null,
            riscoNumeroPessoalAceitoEm: agora,
          },
          create: {
            perfilProfissionalId: perfil.id,
            nomeInstancia: `agendaja-${randomUUID()}`,
            codigoAtivacaoPublico: randomBytes(12).toString("base64url"),
            segredoWebhookHash: hashSegredo(segredoWebhook),
            estado: "AGUARDANDO_QR",
            botAtivo: false,
            riscoNumeroPessoalAceitoEm: agora,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );

    try {
      const resultado = await clienteEvolution.prepararInstancia({
        nomeInstancia: integracao.nomeInstancia,
        segredoWebhook,
      });
      revalidatePath("/painel/integracoes");
      return {
        estado: "AGUARDANDO_QR",
        qrCodeDataUrl: resultado.qrCodeDataUrl,
        expiraEm: new Date(Date.now() + 60_000).toISOString(),
      };
    } catch (erro) {
      await prisma.integracaoWhatsApp.updateMany({
        where: { id: integracao.id, estado: "AGUARDANDO_QR" },
        data: { estado: "ERRO", erroCodigo: codigoErroEvolution(erro) },
      });
      falhaIntegracao();
    }
  });
}

export async function verificarConexaoWhatsAppAction(): Promise<
  ResultadoAction<StatusWhatsAppDTO>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(false);
    const prisma = obterPrisma();
    const integracao = await prisma.integracaoWhatsApp.findUnique({
      where: { perfilProfissionalId: perfil.id },
    });
    if (!integracao) return paraStatus(null);

    try {
      const statusEvolution = await clienteEvolution.obterEstado(
        integracao.nomeInstancia,
      );
      const estado: EstadoConexaoWhatsApp =
        statusEvolution.estado === "open"
          ? "CONECTADA"
          : statusEvolution.estado === "connecting"
            ? "AGUARDANDO_QR"
            : statusEvolution.estado === "close"
              ? "DESCONECTADA"
              : "ERRO";
      const agora = new Date();
      const atualizada = await prisma.integracaoWhatsApp.update({
        where: { id: integracao.id },
        data: {
          estado,
          numeroConectado:
            statusEvolution.numeroConectado ?? integracao.numeroConectado,
          botAtivo: estado === "CONECTADA" ? integracao.botAtivo : false,
          ultimaVerificacaoEm: agora,
          ultimoFuncionamentoEm: estado === "CONECTADA" ? agora : undefined,
          erroCodigo: estado === "ERRO" ? "EVOLUTION_ESTADO_DESCONHECIDO" : null,
        },
      });
      revalidatePath("/painel/integracoes");
      return paraStatus(atualizada);
    } catch (erro) {
      const atualizada = await prisma.integracaoWhatsApp.update({
        where: { id: integracao.id },
        data: {
          estado: "ERRO",
          botAtivo: false,
          ultimaVerificacaoEm: new Date(),
          erroCodigo: codigoErroEvolution(erro),
        },
      });
      revalidatePath("/painel/integracoes");
      return paraStatus(atualizada);
    }
  });
}

export async function alterarBotWhatsAppAction(
  input: AlterarBotWhatsAppInput,
): Promise<ResultadoAction<StatusWhatsAppDTO>> {
  return executarComValidacao(esquemaAlterarBot, input, async ({ ativo }) => {
    const perfil = await exigirPerfilProfissional(true);
    const prisma = obterPrisma();
    const integracao = await prisma.integracaoWhatsApp.findUnique({
      where: { perfilProfissionalId: perfil.id },
    });
    if (!integracao) {
      throw new ErroAplicacao("NAO_ENCONTRADO", "Para usar o assistente virtual, conecte o WhatsApp primeiro lendo o QR Code.");
    }
    if (ativo && !botWhatsAppEstaHabilitado()) {
      throw new ErroAplicacao(
        "INTEGRACAO_INDISPONIVEL",
        "O assistente virtual no WhatsApp ainda não foi liberado para sua conta.",
      );
    }
    if (ativo && integracao.estado !== "CONECTADA") {
      throw new ErroAplicacao(
        "ESTADO_INVALIDO",
        "O WhatsApp precisa estar com status 'Conectado' para ativar o assistente.",
      );
    }
    const atualizada = await prisma.integracaoWhatsApp.update({
      where: { id: integracao.id },
      data: { botAtivo: ativo },
    });
    revalidatePath("/painel/integracoes");
    return paraStatus(atualizada);
  });
}

export async function desconectarWhatsAppAction(): Promise<
  ResultadoAction<null>
> {
  return executarComValidacao(z.undefined(), undefined, async () => {
    const perfil = await exigirPerfilProfissional(true);
    const prisma = obterPrisma();
    const integracao = await prisma.integracaoWhatsApp.findUnique({
      where: { perfilProfissionalId: perfil.id },
    });
    if (!integracao) return null;

    try {
      await clienteEvolution.desconectar(integracao.nomeInstancia);
    } catch (erro) {
      await prisma.integracaoWhatsApp.update({
        where: { id: integracao.id },
        data: {
          estado: "ERRO",
          botAtivo: false,
          erroCodigo: codigoErroEvolution(erro),
        },
      });
      falhaIntegracao();
    }

    await prisma.integracaoWhatsApp.delete({ where: { id: integracao.id } });
    revalidatePath("/painel/integracoes");
    return null;
  });
}
