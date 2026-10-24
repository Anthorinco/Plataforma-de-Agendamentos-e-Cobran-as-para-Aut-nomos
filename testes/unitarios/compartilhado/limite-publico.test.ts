import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  calcularInicioJanela,
  gerarHashOrigem,
  obterOrigemConfiavel,
} from "@/compartilhado/limite-publico";

function criarCabecalhos(valores: Readonly<Record<string, string>>) {
  return new Headers(valores);
}

describe("origem usada no limite público", () => {
  beforeEach(() => vi.stubEnv("ORIGEM_IP_CABECALHO", "x-forwarded-for"));
  afterEach(() => vi.unstubAllEnvs());

  it("usa o IP da Vercel apenas quando este é o header selecionado", () => {
    const origem = obterOrigemConfiavel(
      criarCabecalhos({
        "x-vercel-forwarded-for": "203.0.113.10",
        "x-forwarded-for": "198.51.100.99, 192.0.2.20",
      }),
      "x-vercel-forwarded-for",
    );

    expect(origem).toBe("203.0.113.10");
  });

  it("usa o cabeçalho próprio da Cloudflare quando não está na Vercel", () => {
    const origem = obterOrigemConfiavel(
      criarCabecalhos({ "cf-connecting-ip": "2001:db8::1" }),
      "cf-connecting-ip",
    );

    expect(origem).toBe("2001:db8::1");
  });

  it("usa o último IP no header encaminhado selecionado", () => {
    const origem = obterOrigemConfiavel(
      criarCabecalhos({
        "x-forwarded-for": "198.51.100.99, 192.0.2.20",
      }),
    );

    expect(origem).toBe("192.0.2.20");
  });

  it("ignora headers de outros provedores e não faz fallback entre eles", () => {
    const headers = criarCabecalhos({
      "x-vercel-forwarded-for": "203.0.113.10",
      "cf-connecting-ip": "203.0.113.20",
      "x-forwarded-for": "198.51.100.99, 192.0.2.20",
    });
    expect(obterOrigemConfiavel(headers, "x-forwarded-for")).toBe("192.0.2.20");
    expect(obterOrigemConfiavel(headers, "x-real-ip")).toBe("origem-desconhecida");
    expect(obterOrigemConfiavel(headers, "")).toBe("origem-desconhecida");
  });

  it("não confia em headers sem seleção de ingress fora da Vercel", () => {
    vi.stubEnv("ORIGEM_IP_CABECALHO", undefined);
    vi.stubEnv("VERCEL", undefined);
    const headers = criarCabecalhos({ "x-vercel-forwarded-for": "203.0.113.10" });
    expect(obterOrigemConfiavel(headers)).toBe("origem-desconhecida");
    vi.stubEnv("VERCEL", "1");
    expect(obterOrigemConfiavel(headers)).toBe("203.0.113.10");
    vi.stubEnv("ORIGEM_IP_CABECALHO", "");
    expect(obterOrigemConfiavel(headers)).toBe("203.0.113.10");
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

  it("ignora IPs inválidos ou tentativas de injeção em cabeçalhos", () => {
    const origem = obterOrigemConfiavel(
      criarCabecalhos({
        "x-forwarded-for": "<script>alert(1)</script>, 127.0.0.999, 198.51.100.42",
      }),
    );

    expect(origem).toBe("198.51.100.42");
  });

  it("retorna fallback seguro quando nenhum cabeçalho tem IP válido", () => {
    const origem = obterOrigemConfiavel(
      criarCabecalhos({
        "x-real-ip": "invalido",
        "x-forwarded-for": "falso, 999.999.999.999",
      }),
    );

    expect(origem).toBe("origem-desconhecida");
  });
});
