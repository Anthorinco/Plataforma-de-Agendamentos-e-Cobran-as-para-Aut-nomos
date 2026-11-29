import { randomUUID } from "node:crypto";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import {
  carregarConfiguracaoEvolution,
  type ConfiguracaoEvolution,
} from "@/modulos/integracoes/whatsapp/configuracao";

const TEMPO_LIMITE_MS = 8_000;
const LIMITE_RESPOSTA_BYTES = 1_048_576;
const PNG_TRANSPARENTE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

export type EstadoEvolution = "open" | "connecting" | "close" | "desconhecido";
export type StatusEvolution = Readonly<{
  estado: EstadoEvolution;
  numeroConectado: string | null;
}>;

export type PrepararInstanciaEvolutionInput = Readonly<{
  nomeInstancia: string;
  segredoWebhook: string;
  numeroPareamento?: string;
}>;

export type DadosPareamentoEvolution =
  | Readonly<{ metodo: "QR"; qrCodeDataUrl: string }>
  | Readonly<{ metodo: "CODIGO"; codigo: string }>;

export type ResultadoEnvioEvolution = Readonly<{
  identificadorExterno: string;
}>;

export type ClienteEvolution = Readonly<{
  prepararInstancia(
    input: PrepararInstanciaEvolutionInput,
  ): Promise<DadosPareamentoEvolution>;
  obterEstado(nomeInstancia: string): Promise<StatusEvolution>;
  listarEstadosInstancias(): Promise<ReadonlyMap<string, "open" | "close">>;
  desconectar(nomeInstancia: string): Promise<void>;
  enviarTexto(
    nomeInstancia: string,
    numero: string,
    texto: string,
  ): Promise<ResultadoEnvioEvolution>;
}>;

export class ErroEvolution extends Error {
  constructor(public readonly codigo: string) {
    super("A Evolution API não concluiu a operação.");
    this.name = "ErroEvolution";
  }
}

function codigoHttp(status: number): string {
  return `EVOLUTION_HTTP_${status}`;
}

async function lerJsonSeguro(resposta: Response): Promise<unknown> {
  const texto = await resposta.text();
  if (Buffer.byteLength(texto, "utf8") > LIMITE_RESPOSTA_BYTES) {
    throw new ErroEvolution("EVOLUTION_RESPOSTA_GRANDE");
  }
  if (!texto) return {};
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    throw new ErroEvolution("EVOLUTION_RESPOSTA_INVALIDA");
  }
}

function buscarTexto(objeto: unknown, caminhos: readonly string[][]): string | null {
  for (const caminho of caminhos) {
    let atual: unknown = objeto;
    for (const chave of caminho) {
      if (typeof atual !== "object" || atual === null || !(chave in atual)) {
        atual = null;
        break;
      }
      atual = (atual as Record<string, unknown>)[chave];
    }
    if (typeof atual === "string" && atual.trim()) return atual;
  }
  return null;
}

function normalizarQrCode(valor: string): string {
  if (valor.startsWith("data:image/")) return valor;
  return `data:image/png;base64,${valor}`;
}

function criarClienteReal(configuracao: ConfiguracaoEvolution): ClienteEvolution {
  async function requisitar(
    caminho: string,
    init: RequestInit = {},
  ): Promise<unknown> {
    let resposta: Response;
    try {
      resposta = await fetch(`${configuracao.apiUrl}${caminho}`, {
        ...init,
        headers: {
          apikey: configuracao.apiKey,
          "Content-Type": "application/json",
          ...init.headers,
        },
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      });
    } catch {
      throw new ErroEvolution("EVOLUTION_INDISPONIVEL");
    }

    const corpo = await lerJsonSeguro(resposta);
    if (!resposta.ok) throw new ErroEvolution(codigoHttp(resposta.status));
    return corpo;
  }

  async function configurarWebhook(
    nomeInstancia: string,
    segredoWebhook: string,
  ) {
    await requisitar(`/webhook/set/${encodeURIComponent(nomeInstancia)}`, {
      method: "POST",
      body: JSON.stringify({
        webhook: {
          enabled: true,
          url: configuracao.webhookPublicUrl,
          byEvents: false,
          base64: false,
          events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"],
          headers: { Authorization: `Bearer ${segredoWebhook}` },
        },
      }),
    });
  }

  return {
    async prepararInstancia({ nomeInstancia, segredoWebhook, numeroPareamento }) {
      let criada = false;
      let respostaCriacao: unknown = null;
      try {
        respostaCriacao = await requisitar("/instance/create", {
          method: "POST",
          body: JSON.stringify({
            instanceName: nomeInstancia,
            qrcode: true,
            integration: "WHATSAPP-BAILEYS",
            ...(numeroPareamento ? { number: numeroPareamento } : {}),
          }),
        });
        criada = true;
      } catch (erro) {
        if (!(erro instanceof ErroEvolution) || erro.codigo !== "EVOLUTION_HTTP_403") {
          throw erro;
        }
      }

      try {
        await configurarWebhook(nomeInstancia, segredoWebhook);
        const codigoCriacao = buscarTexto(respostaCriacao, [
          ["qrcode", "pairingCode"],
          ["pairingCode"],
        ]);
        if (numeroPareamento && codigoCriacao) {
          return { metodo: "CODIGO", codigo: codigoCriacao };
        }
        const qrCriacao = buscarTexto(respostaCriacao, [
          ["qrcode", "base64"],
          ["base64"],
        ]);
        const respostaQr = qrCriacao && !numeroPareamento
          ? null
          : await requisitar(
              `/instance/connect/${encodeURIComponent(nomeInstancia)}${numeroPareamento ? `?number=${encodeURIComponent(numeroPareamento)}` : ""}`,
            );
        if (numeroPareamento) {
          const codigo = buscarTexto(respostaQr, [["pairingCode"], ["qrcode", "pairingCode"]]);
          if (!codigo) throw new ErroEvolution("EVOLUTION_CODIGO_AUSENTE");
          return { metodo: "CODIGO", codigo };
        }
        const qrCode = qrCriacao ?? buscarTexto(respostaQr, [["base64"], ["qrcode", "base64"]]);
        if (!qrCode) throw new ErroEvolution("EVOLUTION_QR_AUSENTE");
        return { metodo: "QR", qrCodeDataUrl: normalizarQrCode(qrCode) };
      } catch (erro) {
        if (criada) {
          try {
            await requisitar(`/instance/delete/${encodeURIComponent(nomeInstancia)}`, {
              method: "DELETE",
            });
          } catch {
            // O erro original é mais útil; a limpeza será repetida manualmente.
          }
        }
        throw erro;
      }
    },

    async obterEstado(nomeInstancia) {
      const resposta = await requisitar(
        `/instance/connectionState/${encodeURIComponent(nomeInstancia)}`,
      );
      const estado = buscarTexto(resposta, [["instance", "state"], ["state"]]);
      const estadoNormalizado =
        estado === "open" || estado === "connecting" || estado === "close"
          ? estado
          : "desconhecido";
      let numeroConectado: string | null = null;
      if (estadoNormalizado === "open") {
        try {
          const instancias = await requisitar("/instance/fetchInstances");
          if (Array.isArray(instancias)) {
            const encontrada = instancias.find((item) =>
              buscarTexto(item, [["instance", "instanceName"], ["name"]]) ===
              nomeInstancia,
            );
            const jid = buscarTexto(encontrada, [
              ["instance", "ownerJid"],
              ["ownerJid"],
              ["owner"],
            ]);
            numeroConectado = jid?.split("@")[0].replace(/\D/g, "") || null;
          }
        } catch {
          // O número é informativo; a conexão continua válida sem ele.
        }
      }
      return { estado: estadoNormalizado, numeroConectado };
    },

    async listarEstadosInstancias() {
      const instancias = await requisitar("/instance/fetchInstances");
      if (!Array.isArray(instancias)) throw new ErroEvolution("EVOLUTION_RESPOSTA_INVALIDA");
      const estados = new Map<string, "open" | "close">();
      for (const instancia of instancias) {
        const estado = buscarTexto(instancia, [["connectionStatus"], ["instance", "state"]]);
        const nome = buscarTexto(instancia, [["name"], ["instance", "instanceName"]]);
        if (nome && (estado === "open" || estado === "close")) estados.set(nome, estado);
      }
      return estados;
    },

    async desconectar(nomeInstancia) {
      await requisitar(`/instance/delete/${encodeURIComponent(nomeInstancia)}`, {
        method: "DELETE",
      });
    },

    async enviarTexto(nomeInstancia, numero, texto) {
      // A fila controla as retentativas; repetir aqui pode duplicar um envio aceito antes do timeout.
      const resposta = await requisitar(
        `/message/sendText/${encodeURIComponent(nomeInstancia)}`,
        {
          method: "POST",
          body: JSON.stringify({ number: numero, text: texto, linkPreview: false }),
        },
      );
      return {
        identificadorExterno:
          buscarTexto(resposta, [["key", "id"], ["id"]]) ?? randomUUID(),
      };
    },
  };
}

function criarClienteSimulado(): ClienteEvolution {
  return {
    async prepararInstancia({ numeroPareamento }) {
      return numeroPareamento
        ? { metodo: "CODIGO", codigo: "ABCD1234" }
        : { metodo: "QR", qrCodeDataUrl: PNG_TRANSPARENTE };
    },
    async obterEstado() {
      return { estado: "open", numeroConectado: null };
    },
    async listarEstadosInstancias() {
      return new Map<string, "open" | "close">();
    },
    async desconectar() {},
    async enviarTexto() {
      return { identificadorExterno: `simulado-${randomUUID()}` };
    },
  };
}

export function criarClienteEvolution(
  configuracao = carregarConfiguracaoEvolution(),
): ClienteEvolution {
  return configuracao.simulacaoAtiva
    ? criarClienteSimulado()
    : criarClienteReal(configuracao);
}

export const clienteEvolution: ClienteEvolution = {
  prepararInstancia(input) {
    return criarClienteEvolution().prepararInstancia(input);
  },
  obterEstado(nomeInstancia) {
    return criarClienteEvolution().obterEstado(nomeInstancia);
  },
  listarEstadosInstancias() {
    return criarClienteEvolution().listarEstadosInstancias();
  },
  desconectar(nomeInstancia) {
    return criarClienteEvolution().desconectar(nomeInstancia);
  },
  enviarTexto(nomeInstancia, numero, texto) {
    if (!numero.replace(/\D/g, "")) {
      throw new ErroAplicacao("DADOS_INVALIDOS", "O telefone é inválido.");
    }
    return criarClienteEvolution().enviarTexto(
      nomeInstancia,
      numero.replace(/\D/g, ""),
      texto,
    );
  },
};
