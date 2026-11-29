import { z } from "zod";

const esquemaChaveMensagem = z.looseObject({
  remoteJid: z.string().trim().min(1).max(180),
  fromMe: z.boolean(),
  id: z.string().trim().min(1).max(200),
});

const esquemaMensagem = z.looseObject({
  conversation: z.string().max(4_096).optional(),
  extendedTextMessage: z
    .looseObject({ text: z.string().max(4_096) })
    .optional(),
});

export const esquemaWebhookEvolution = z.looseObject({
  event: z.literal("messages.upsert"),
  instance: z.string().trim().min(1).max(128),
  data: z.looseObject({
    key: esquemaChaveMensagem,
    message: esquemaMensagem,
  }),
});

const esquemaAtualizacaoConexao = z.looseObject({
  event: z.literal("connection.update"),
  instance: esquemaWebhookEvolution.shape.instance,
  data: z.looseObject({ state: z.string().trim().min(1).max(32) }),
});

const esquemaEventoEvolution = z.discriminatedUnion("event", [
  esquemaWebhookEvolution,
  esquemaAtualizacaoConexao,
]);

export type MensagemEvolutionNormalizada = Readonly<{
  instancia: string;
  mensagemId: string;
  numeroTelefone: string;
  texto: string;
}>;

export type ResultadoNormalizacaoWebhook =
  | Readonly<{ tipo: "PROCESSAR"; mensagem: MensagemEvolutionNormalizada }>
  | Readonly<{ tipo: "CONEXAO"; instancia: string; estado: string }>
  | Readonly<{
      tipo: "IGNORAR";
      motivo: "GRUPO" | "ENVIADA_POR_MIM" | "NAO_PRIVADA" | "SEM_TEXTO";
      instancia: string;
    }>;

export function normalizarWebhookEvolution(
  payload: unknown,
): ResultadoNormalizacaoWebhook {
  const dados = esquemaEventoEvolution.parse(payload);
  if (dados.event === "connection.update") {
    return { tipo: "CONEXAO", instancia: dados.instance, estado: dados.data.state };
  }

  const jid = dados.data.key.remoteJid;
  if (dados.data.key.fromMe) {
    return { tipo: "IGNORAR", motivo: "ENVIADA_POR_MIM", instancia: dados.instance };
  }
  if (jid.endsWith("@g.us")) {
    return { tipo: "IGNORAR", motivo: "GRUPO", instancia: dados.instance };
  }
  if (!jid.endsWith("@s.whatsapp.net")) {
    return { tipo: "IGNORAR", motivo: "NAO_PRIVADA", instancia: dados.instance };
  }

  const numeroTelefone = jid.slice(0, -"@s.whatsapp.net".length).replace(/\D/g, "");
  const texto = (
    dados.data.message.conversation ??
    dados.data.message.extendedTextMessage?.text ??
    ""
  ).trim();
  if (!numeroTelefone || !texto) {
    return { tipo: "IGNORAR", motivo: "SEM_TEXTO", instancia: dados.instance };
  }

  return {
    tipo: "PROCESSAR",
    mensagem: {
      instancia: dados.instance,
      mensagemId: dados.data.key.id,
      numeroTelefone,
      texto,
    },
  };
}
