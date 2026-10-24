import { describe, expect, it, vi } from "vitest";

import { CorpoRequisicaoMuitoGrande, lerCorpoLimitado } from "@/compartilhado/corpo-requisicao";

describe("corpo limitado dos webhooks", () => {
  it("cancela o stream assim que cruza o limite, sem Content-Length", async () => {
    const cancelar = vi.fn();
    let lidos = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controlador) {
        lidos++;
        controlador.enqueue(new Uint8Array(4));
      },
      cancel: cancelar,
    }, { highWaterMark: 0 });
    const requisicao = new Request("http://localhost/webhook", {
      method: "POST", body: stream, duplex: "half",
    } as RequestInit & { duplex: "half" });

    await expect(lerCorpoLimitado(requisicao, 8)).rejects.toBeInstanceOf(CorpoRequisicaoMuitoGrande);
    expect(lidos).toBe(3);
    expect(cancelar).toHaveBeenCalledOnce();
  });

  it("preserva o texto bruto UTF-8 usado para verificar assinaturas", async () => {
    const texto = '{"nome":"João"}\n';
    const bytes = new TextEncoder().encode(texto);
    const requisicao = new Request("http://localhost/webhook", {
      method: "POST",
      body: new ReadableStream({ start(controlador) {
        for (const byte of bytes) controlador.enqueue(new Uint8Array([byte]));
        controlador.close();
      } }),
      duplex: "half",
    } as RequestInit & { duplex: "half" });
    expect(await lerCorpoLimitado(requisicao, bytes.length)).toBe(texto);
  });
});
