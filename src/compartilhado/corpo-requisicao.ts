export class CorpoRequisicaoMuitoGrande extends Error {
  constructor() {
    super("Payload muito grande");
  }
}

export async function lerCorpoLimitado(
  requisicao: Request,
  limiteBytes = 256 * 1_024,
): Promise<string> {
  const tamanhoDeclarado = Number(requisicao.headers.get("content-length") ?? 0);
  if (tamanhoDeclarado > limiteBytes) {
    await requisicao.body?.cancel().catch(() => undefined);
    throw new CorpoRequisicaoMuitoGrande();
  }
  if (!requisicao.body) return "";

  const leitor = requisicao.body.getReader();
  const partes: Uint8Array[] = [];
  let tamanho = 0;
  try {
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      tamanho += value.byteLength;
      if (tamanho > limiteBytes) {
        await leitor.cancel().catch(() => undefined);
        throw new CorpoRequisicaoMuitoGrande();
      }
      partes.push(value);
    }
    return Buffer.concat(partes, tamanho).toString("utf8");
  } finally {
    leitor.releaseLock();
  }
}
