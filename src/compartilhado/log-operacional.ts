import { randomUUID } from "node:crypto";

function codigoSeguro(erro: unknown): string {
  if (typeof erro === "object" && erro !== null && "code" in erro) {
    return String(erro.code).slice(0, 80);
  }
  return erro instanceof Error ? erro.name.slice(0, 80) : "ERRO_DESCONHECIDO";
}

export function registrarErroOperacional(
  evento: string,
  erro: unknown,
  correlacaoId = randomUUID(),
): void {
  console.error(
    JSON.stringify({
      nivel: "erro",
      evento,
      correlacaoId,
      erroCodigo: codigoSeguro(erro),
      registradoEm: new Date().toISOString(),
    }),
  );
}
