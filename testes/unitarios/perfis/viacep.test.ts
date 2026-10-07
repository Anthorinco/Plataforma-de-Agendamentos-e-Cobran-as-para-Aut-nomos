import { describe, expect, it, vi } from "vitest";

import {
  ErroConsultaCep,
  criarAdaptadorViaCepHttp,
  criarAdaptadorViaCepMemoria,
} from "@/modulos/perfis/viacep";

describe("consulta de CEP", () => {
  it("consulta e normaliza um endereço da implementação em memória", async () => {
    const adaptador = criarAdaptadorViaCepMemoria({
      "57035-180": {
        cidade: "Maceió",
        estado: "al",
        logradouro: "Rua Exemplo",
        bairro: "Ponta Verde",
      },
    });

    await expect(adaptador.consultar("57035-180")).resolves.toEqual({
      cidade: "Maceió",
      estado: "AL",
      logradouro: "Rua Exemplo",
      bairro: "Ponta Verde",
    });
  });

  it("recusa CEP inválido antes da integração HTTP", async () => {
    const fetcher = vi.fn();
    const adaptador = criarAdaptadorViaCepHttp({ fetcher });

    await expect(adaptador.consultar("123")).rejects.toMatchObject({
      codigo: "CEP_INVALIDO",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("recusa resposta incompleta do ViaCEP", async () => {
    const adaptador = criarAdaptadorViaCepHttp({
      fetcher: vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ localidade: "Maceió" }), { status: 200 }),
      ),
    });

    await expect(adaptador.consultar("57035180")).rejects.toMatchObject({
      codigo: "RESPOSTA_INVALIDA",
    });
  });

  it("cancela uma consulta anterior e diferencia timeout", async () => {
    const fetcher = vi.fn(
      (_entrada: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolver, rejeitar) => {
          init?.signal?.addEventListener("abort", () =>
            rejeitar(new DOMException("Abortado", "AbortError")),
          );
        }),
    );
    const adaptador = criarAdaptadorViaCepHttp({ fetcher, timeoutMs: 5 });
    const controlador = new AbortController();
    const cancelada = adaptador.consultar("57035180", controlador.signal);
    controlador.abort();

    await expect(cancelada).rejects.toEqual(
      new ErroConsultaCep("CANCELADA", "Consulta de CEP cancelada."),
    );
    await expect(adaptador.consultar("57035180")).rejects.toMatchObject({
      codigo: "TEMPO_ESGOTADO",
    });
  });
});
