import { afterEach, describe, expect, it, vi } from "vitest";

import { ErroAplicacao } from "@/compartilhado/erro-aplicacao";
import { criarClienteEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";
import { carregarConfiguracaoEvolution } from "@/modulos/integracoes/whatsapp/configuracao";
import { normalizarWebhookEvolution } from "@/modulos/integracoes/whatsapp/esquemas";

function payload(overrides: Record<string, unknown> = {}) {
  return {
    event: "messages.upsert",
    instance: "agendaja-profissional-a",
    data: {
      key: {
        remoteJid: "5579999999999@s.whatsapp.net",
        fromMe: false,
        id: "mensagem-real-123",
      },
      message: { conversation: "AGENDAJA codigo_123" },
    },
    ...overrides,
  };
}

describe("validação do webhook Evolution", () => {
  it("extrai somente os campos necessários de uma mensagem privada", () => {
    expect(normalizarWebhookEvolution(payload())).toEqual({
      tipo: "PROCESSAR",
      mensagem: {
        instancia: "agendaja-profissional-a",
        mensagemId: "mensagem-real-123",
        numeroTelefone: "5579999999999",
        texto: "AGENDAJA codigo_123",
      },
    });
  });

  it("ignora grupo, mensagem própria e mídia sem texto", () => {
    expect(
      normalizarWebhookEvolution(
        payload({
          data: {
            key: {
              remoteJid: "123@g.us",
              fromMe: false,
              id: "grupo-1",
            },
            message: { conversation: "oi" },
          },
        }),
      ),
    ).toMatchObject({ tipo: "IGNORAR", motivo: "GRUPO" });
    expect(
      normalizarWebhookEvolution(
        payload({
          data: {
            key: {
              remoteJid: "5579999999999@s.whatsapp.net",
              fromMe: true,
              id: "propria-1",
            },
            message: { conversation: "oi" },
          },
        }),
      ),
    ).toMatchObject({ tipo: "IGNORAR", motivo: "ENVIADA_POR_MIM" });
    expect(
      normalizarWebhookEvolution(
        payload({
          data: {
            key: {
              remoteJid: "5579999999999@s.whatsapp.net",
              fromMe: false,
              id: "midia-1",
            },
            message: { imageMessage: { caption: "não suportado" } },
          },
        }),
      ),
    ).toMatchObject({ tipo: "IGNORAR", motivo: "SEM_TEXTO" });
  });

  it("rejeita evento sem ID real", () => {
    expect(() =>
      normalizarWebhookEvolution(
        payload({
          data: {
            key: {
              remoteJid: "5579999999999@s.whatsapp.net",
              fromMe: false,
              id: "",
            },
            message: { conversation: "oi" },
          },
        }),
      ),
    ).toThrow();
  });
});

describe("configuração Evolution", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("rejeita HTTP e hostname diferente do permitido", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EVOLUTION_API_URL", "http://evolution.exemplo.com");
    vi.stubEnv("EVOLUTION_API_HOST_PERMITIDO", "evolution.exemplo.com");
    vi.stubEnv("EVOLUTION_API_KEY", "chave-com-tamanho-seguro");
    vi.stubEnv(
      "EVOLUTION_WEBHOOK_PUBLIC_URL",
      "https://app.exemplo.com/api/webhooks/whatsapp",
    );
    expect(() => carregarConfiguracaoEvolution()).toThrow(ErroAplicacao);

    vi.stubEnv("EVOLUTION_API_URL", "https://outro.exemplo.com");
    expect(() => carregarConfiguracaoEvolution()).toThrow(ErroAplicacao);
  });

  it("só permite simulação quando explicitamente ativada no desenvolvimento", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("WHATSAPP_SIMULATION_ENABLED", "true");
    expect(carregarConfiguracaoEvolution().simulacaoAtiva).toBe(true);

    vi.stubEnv("NODE_ENV", "production");
    expect(() => carregarConfiguracaoEvolution()).toThrow(ErroAplicacao);
  });

  it("assina mensagens e conexão com base64 desligado e segredo próprio", async () => {
    const fetchSimulado = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ qrcode: { base64: "abc123" } }), {
          status: 201,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchSimulado);
    const cliente = criarClienteEvolution({
      apiUrl: "https://evolution.agendaja.test",
      apiKey: "chave-global-segura",
      webhookPublicUrl: "https://app.agendaja.test/api/webhooks/whatsapp",
      maximoInstancias: 1,
      simulacaoAtiva: false,
    });

    await cliente.prepararInstancia({
      nomeInstancia: "instancia-1",
      segredoWebhook: "segredo-individual-webhook",
    });

    const [, configuracaoWebhook] = fetchSimulado.mock.calls;
    const corpo = JSON.parse(
      String((configuracaoWebhook[1] as RequestInit).body),
    ) as Record<string, unknown>;
    expect(corpo).toEqual({
      webhook: {
        enabled: true,
        url: "https://app.agendaja.test/api/webhooks/whatsapp",
        byEvents: false,
        base64: false,
        events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"],
        headers: { Authorization: "Bearer segredo-individual-webhook" },
      },
    });
    expect(corpo).not.toHaveProperty("webhookBase64");
  });

  it("identifica instâncias abertas e fechadas, sem presumir o estado das demais", async () => {
    const fetchSimulado = vi.fn().mockResolvedValue(
      Response.json([
        { name: "legada-fechada", connectionStatus: "close" },
        { name: "legada-conectada", connectionStatus: "open" },
        { name: "legada-sem-estado" },
      ]),
    );
    vi.stubGlobal("fetch", fetchSimulado);
    const cliente = criarClienteEvolution({
      apiUrl: "https://evolution.agendaja.test",
      apiKey: "chave-global-segura",
      webhookPublicUrl: "https://app.agendaja.test/api/webhooks/whatsapp",
      maximoInstancias: 1,
      simulacaoAtiva: false,
    });

    expect(await cliente.listarEstadosInstancias()).toEqual(new Map([
      ["legada-fechada", "close"],
      ["legada-conectada", "open"],
    ]));
  });

  it("solicita código de pareamento ao criar a instância com número", async () => {
    const fetchSimulado = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ qrcode: { pairingCode: "ABCD1234" } }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchSimulado);
    const cliente = criarClienteEvolution({
      apiUrl: "https://evolution.agendaja.test",
      apiKey: "chave-global-segura",
      webhookPublicUrl: "https://app.agendaja.test/api/webhooks/whatsapp",
      maximoInstancias: 1,
      simulacaoAtiva: false,
    });

    await expect(cliente.prepararInstancia({
      nomeInstancia: "instancia-1",
      segredoWebhook: "segredo-individual-webhook",
      numeroPareamento: "5582999999999",
    })).resolves.toEqual({ metodo: "CODIGO", codigo: "ABCD1234" });
    expect(JSON.parse(String((fetchSimulado.mock.calls[0][1] as RequestInit).body))).toMatchObject({
      number: "5582999999999",
      integration: "WHATSAPP-BAILEYS",
    });
  });
});


describe("envio sem repetição imediata", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("deixa a nova tentativa para a fila quando a resposta da Evolution falha", async () => {
    const enviar = vi.fn().mockRejectedValue(new Error("timeout após envio"));
    vi.stubGlobal("fetch", enviar);
    const cliente = criarClienteEvolution({
      apiUrl: "https://evolution.agendaja.test", apiKey: "chave-de-teste",
      webhookPublicUrl: "https://app.agendaja.test/api/webhooks/whatsapp",
      maximoInstancias: 1, simulacaoAtiva: false,
    });
    await expect(cliente.enviarTexto("instancia", "5579999999999", "Olá")).rejects.toThrow();
    expect(enviar).toHaveBeenCalledTimes(1);
  });
});


describe("respostas de texto sem consulta para prévia de links", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("desliga a prévia mantendo o conteúdo e o destinatário", async () => {
    const enviar = vi.fn().mockResolvedValue(new Response(JSON.stringify({ key: { id: "mensagem-1" } })));
    vi.stubGlobal("fetch", enviar);
    const cliente = criarClienteEvolution({
      apiUrl: "https://evolution.agendaja.test", apiKey: "chave-de-teste",
      webhookPublicUrl: "https://app.agendaja.test/api/webhooks/whatsapp",
      maximoInstancias: 1, simulacaoAtiva: false,
    });
    await cliente.enviarTexto("instancia", "5579999999999", "Acesse https://app.agendaja.test");
    expect(JSON.parse(enviar.mock.calls[0][1].body)).toEqual({
      number: "5579999999999", text: "Acesse https://app.agendaja.test", linkPreview: false,
    });
  });
});
