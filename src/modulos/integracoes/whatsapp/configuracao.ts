import { z } from "zod";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";

const esquemaConfiguracao = z.object({
  EVOLUTION_API_URL: z.url(),
  EVOLUTION_API_HOST_PERMITIDO: z.string().trim().min(1),
  EVOLUTION_API_KEY: z.string().trim().min(16),
  EVOLUTION_WEBHOOK_PUBLIC_URL: z.url(),
  WHATSAPP_MAX_INSTANCES: z.coerce.number().int().min(1).max(100).default(1),
});

export type ConfiguracaoEvolution = Readonly<{
  apiUrl: string;
  apiKey: string;
  webhookPublicUrl: string;
  maximoInstancias: number;
  simulacaoAtiva: boolean;
}>;

function validarHttps(url: URL, nome: string) {
  if (url.protocol !== "https:") {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      `${nome} deve usar HTTPS.`,
    );
  }
}

export function botWhatsAppEstaHabilitado(): boolean {
  return process.env.WHATSAPP_BOT_ENABLED === "true";
}

export function carregarConfiguracaoEvolution(): ConfiguracaoEvolution {
  const simulacaoAtiva =
    process.env.NODE_ENV === "development" &&
    process.env.WHATSAPP_SIMULATION_ENABLED === "true";

  if (simulacaoAtiva) {
    return {
      apiUrl: "https://simulacao.evolution.invalid",
      apiKey: "simulacao-desenvolvimento",
      webhookPublicUrl: "https://simulacao.agendaja.invalid/api/webhooks/whatsapp",
      maximoInstancias: Number(process.env.WHATSAPP_MAX_INSTANCES ?? 1),
      simulacaoAtiva: true,
    };
  }

  const resultado = esquemaConfiguracao.safeParse(process.env);
  if (!resultado.success) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "A integração com WhatsApp não está configurada.",
    );
  }

  const apiUrl = new URL(resultado.data.EVOLUTION_API_URL);
  const webhookUrl = new URL(resultado.data.EVOLUTION_WEBHOOK_PUBLIC_URL);
  validarHttps(apiUrl, "A URL da Evolution");
  validarHttps(webhookUrl, "A URL pública do webhook");

  if (apiUrl.hostname !== resultado.data.EVOLUTION_API_HOST_PERMITIDO) {
    throw new ErroAplicacao(
      "INTEGRACAO_INDISPONIVEL",
      "O endereço da Evolution não está na lista permitida.",
    );
  }

  return {
    apiUrl: apiUrl.origin,
    apiKey: resultado.data.EVOLUTION_API_KEY,
    webhookPublicUrl: webhookUrl.toString(),
    maximoInstancias: resultado.data.WHATSAPP_MAX_INSTANCES,
    simulacaoAtiva: false,
  };
}
