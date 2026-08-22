import { describe, expect, it } from "vitest";

import {
  calcularInicioJanela,
  gerarHashOrigem,
  obterOrigemConfiavel,
} from "@/compartilhado/limite-publico";

function criarCabecalhos(valores: Readonly<Record<string, string>>) {
  return new Headers(valores);
}

describe("origem usada no limite público", () => {
  it("prioriza o IP preservado pela Vercel sobre cabeçalhos falsificáveis", () => {
    const origem = obterOrigemConfiavel(
      criarCabecalhos({
        "x-vercel-forwarded-for": "203.0.113.10",
        "x-forwarded-for": "198.51.100.99, 192.0.2.20",
      }),
    );

    expect(origem).toBe("203.0.113.10");
  });

  it("usa o cabeçalho próprio da Cloudflare quando não está na Vercel", () => {
    const origem = obterOrigemConfiavel(
      criarCabecalhos({ "cf-connecting-ip": "2001:db8::1" }),
    );

    expect(origem).toBe("2001:db8::1");
  });

  it("usa o último proxy conhecido apenas como fallback", () => {
    const origem = obterOrigemConfiavel(
      criarCabecalhos({
        "x-forwarded-for": "198.51.100.99, 192.0.2.20",
      }),
    );

    expect(origem).toBe("192.0.2.20");
  });

  it("protege a origem com HMAC e não com hash simples", () => {
    const primeiro = gerarHashOrigem(
      "203.0.113.10",
      "segredo-de-teste-com-pelo-menos-32-caracteres-a",
    );
    const segundo = gerarHashOrigem(
      "203.0.113.10",
      "segredo-de-teste-com-pelo-menos-32-caracteres-b",
    );

    expect(primeiro).toHaveLength(64);
    expect(segundo).toHaveLength(64);
    expect(primeiro).not.toBe(segundo);
  });

  it("usa janelas determinísticas para permitir incremento atômico", () => {
    expect(
      calcularInicioJanela(new Date("2026-08-21T12:14:59.000Z"), 15),
    ).toEqual(new Date("2026-08-21T12:00:00.000Z"));
    expect(
      calcularInicioJanela(new Date("2026-08-21T12:15:00.000Z"), 15),
    ).toEqual(new Date("2026-08-21T12:15:00.000Z"));
  });
});
