import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  variosBancos: vi.fn(),
  garantirIndicesIniciais: vi.fn(),
  buscarDiretorioDoRegistro: vi.fn(),
  findFirst: vi.fn(),
}));

vi.mock("@/compartilhado/config-bancos", () => ({
  variosBancos: mocks.variosBancos,
}));
vi.mock("@/compartilhado/indices-bancos", () => ({
  garantirIndicesIniciais: mocks.garantirIndicesIniciais,
}));
vi.mock("@/modulos/perfis/diretorio-registro", () => ({
  buscarDiretorioDoRegistro: mocks.buscarDiretorioDoRegistro,
}));
vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: async () => ({
    perfilProfissional: { findFirst: mocks.findFirst },
  }),
}));

import {
  limparCacheDiretorioPublicado,
  possuiPerfisPublicadosNoDiretorio,
} from "@/modulos/perfis/consultas";

describe("possuiPerfisPublicadosNoDiretorio", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-23T12:00:00Z"));
    limparCacheDiretorioPublicado();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("inicializa índices antes de consultar o catálogo em vários bancos e usa cache pelo TTL", async () => {
    const ordem: string[] = [];
    mocks.variosBancos.mockReturnValue(true);
    mocks.garantirIndicesIniciais.mockImplementation(async () => {
      ordem.push("garantirIndicesIniciais");
    });
    mocks.buscarDiretorioDoRegistro.mockImplementation(() => {
      ordem.push("buscarDiretorioDoRegistro");
      return { itens: [], pagina: 1, itensPorPagina: 1, totalItens: 1, totalPaginas: 1 };
    });

    expect(await possuiPerfisPublicadosNoDiretorio()).toBe(true);
    expect(ordem).toEqual([
      "garantirIndicesIniciais",
      "buscarDiretorioDoRegistro",
    ]);
    expect(mocks.findFirst).not.toHaveBeenCalled();

    // Segunda chamada dentro do TTL de 30s usa cache sem reconsultar
    expect(await possuiPerfisPublicadosNoDiretorio()).toBe(true);
    expect(mocks.garantirIndicesIniciais).toHaveBeenCalledTimes(1);
    expect(mocks.buscarDiretorioDoRegistro).toHaveBeenCalledTimes(1);
  });

  it("não grava falso negativo em cache quando a inicialização dos índices falha", async () => {
    mocks.variosBancos.mockReturnValue(true);
    mocks.garantirIndicesIniciais
      .mockRejectedValueOnce(new Error("banco temporariamente indisponível"))
      .mockResolvedValueOnce(undefined);
    mocks.buscarDiretorioDoRegistro.mockReturnValue({
      itens: [],
      pagina: 1,
      itensPorPagina: 1,
      totalItens: 2,
      totalPaginas: 2,
    });

    expect(await possuiPerfisPublicadosNoDiretorio()).toBe(false);
    expect(mocks.buscarDiretorioDoRegistro).not.toHaveBeenCalled();

    // Próxima chamada imediata tenta novamente e reflete perfis publicados
    expect(await possuiPerfisPublicadosNoDiretorio()).toBe(true);
    expect(mocks.garantirIndicesIniciais).toHaveBeenCalledTimes(2);
    expect(mocks.buscarDiretorioDoRegistro).toHaveBeenCalledTimes(1);
  });

  it("consulta Prisma diretamente em banco único sem chamar garantirIndicesIniciais", async () => {
    mocks.variosBancos.mockReturnValue(false);
    mocks.findFirst.mockResolvedValueOnce({ id: "perfil-1" });

    expect(await possuiPerfisPublicadosNoDiretorio()).toBe(true);
    expect(mocks.garantirIndicesIniciais).not.toHaveBeenCalled();
    expect(mocks.buscarDiretorioDoRegistro).not.toHaveBeenCalled();
    expect(mocks.findFirst).toHaveBeenCalledTimes(1);
  });

  it("ignora escrita em cache se houver invalidação concorrente durante a leitura", async () => {
    mocks.variosBancos.mockReturnValue(true);
    let resolverIndices!: () => void;
    mocks.garantirIndicesIniciais
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolverIndices = resolve;
          }),
      )
      .mockResolvedValueOnce(undefined);
    mocks.buscarDiretorioDoRegistro
      .mockReturnValueOnce({
        itens: [],
        pagina: 1,
        itensPorPagina: 1,
        totalItens: 0,
        totalPaginas: 0,
      })
      .mockReturnValueOnce({
        itens: [],
        pagina: 1,
        itensPorPagina: 1,
        totalItens: 1,
        totalPaginas: 1,
      });

    const leituraAntiga = possuiPerfisPublicadosNoDiretorio();
    limparCacheDiretorioPublicado();
    resolverIndices();

    expect(await leituraAntiga).toBe(false);
    expect(await possuiPerfisPublicadosNoDiretorio()).toBe(true);
    expect(mocks.buscarDiretorioDoRegistro).toHaveBeenCalledTimes(2);
  });
});
