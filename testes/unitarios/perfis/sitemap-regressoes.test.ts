import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const d = vi.hoisted(() => ({ varios: vi.fn(), perfis: vi.fn(), catalogo: vi.fn(), indices: vi.fn() }));
vi.mock("@/compartilhado/prisma", () => ({ obterPrisma: () => ({ perfilProfissional: { findMany: d.perfis } }) }));
vi.mock("@/compartilhado/config-bancos", () => ({ variosBancos: d.varios }));
vi.mock("@/compartilhado/indices-bancos", () => ({ garantirIndicesIniciais: d.indices }));
vi.mock("@/compartilhado/registro-bancos", () => ({ listarCatalogo: d.catalogo }));
import sitemap from "@/app/sitemap";
import { FILTRO_PERFIS_VISIVEIS } from "@/modulos/perfis/visibilidade";

const publicavel = {
  id: "perfil", slug: "studio-publico", clerkUsuarioId: "usuario-publico",
  nomePublico: "Studio", categoria: "BARBEARIA", telefoneWhatsapp: "5579999999999", cidade: "Lagarto", estado: "SE",
  instrucoesCobrancaExterna: null, servicos: [{ regraCobranca: "PRESENCIAL" }], janelasAtendimento: [{ id: "janela" }],
  assinatura: { estado: "ATIVA", fimTeste: new Date("2026-10-01"), fimPeriodoAtual: new Date("2026-11-24") }, atualizadoEm: new Date("2026-10-20"),
};

describe("sitemap só anuncia perfis publicáveis", () => {
  beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date("2026-10-24T12:00:00Z")); });
  afterEach(() => vi.useRealTimers());
  it.each([false, true])("exclui incompletos e vencidos, vários bancos=%s", async (varios) => {
    d.varios.mockReturnValue(varios);
    const registros = [
      publicavel,
      { ...publicavel, slug: "sem-servico", servicos: [] },
      { ...publicavel, slug: "sem-grade", janelasAtendimento: [] },
      { ...publicavel, slug: "sem-assinatura", assinatura: null },
      { ...publicavel, slug: "teste-vencido", assinatura: { ...publicavel.assinatura, estado: "TESTE_ATIVO", fimTeste: new Date("2026-10-23") } },
      { ...publicavel, slug: "periodo-vencido", assinatura: { ...publicavel.assinatura, fimPeriodoAtual: new Date("2026-10-23") } },
    ];
    d.perfis.mockResolvedValue(registros); d.catalogo.mockReturnValue(registros);
    const rotas = (await sitemap()).filter(({ url }) => url.includes("/p/"));
    expect(rotas.map(({ url }) => new URL(url).pathname)).toEqual(["/p/studio-publico"]);
    if (!varios) expect(d.perfis).toHaveBeenCalledWith(expect.objectContaining({ where: FILTRO_PERFIS_VISIVEIS, include: expect.any(Object) }));
    else expect(d.indices).toHaveBeenCalledOnce();
  });
  it("omite contas de demonstração do catálogo mesmo com maiúsculas", async () => {
    d.varios.mockReturnValue(true);
    d.catalogo.mockReturnValue([publicavel, ...["anthonidev", "ANTHONI-DEV", "barbearia-linha-fina-reels"].map((slug) => ({ ...publicavel, slug }))]);
    expect((await sitemap()).filter(({ url }) => url.includes("/p/")).map(({ url }) => new URL(url).pathname)).toEqual(["/p/studio-publico"]);
  });
  it("falha de banco preserva apenas rotas institucionais", async () => {
    d.varios.mockReturnValue(false); d.perfis.mockRejectedValue(new Error("banco indisponível"));
    const rotas = await sitemap();
    expect(rotas).toHaveLength(6);
    expect(rotas.every(({ url }) => !url.includes("/p/"))).toBe(true);
  });
});
