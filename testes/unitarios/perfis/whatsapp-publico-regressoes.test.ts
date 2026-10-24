import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const d = vi.hoisted(() => ({ integracao: vi.fn(), habilitado: vi.fn() }));
vi.mock("@/compartilhado/prisma", () => ({ obterPrisma: () => ({ integracaoWhatsApp: { findUnique: d.integracao }, avaliacao: { aggregate: async () => ({ _avg: { nota: null }, _count: { _all: 0 } }) } }) }));
vi.mock("@/compartilhado/roteamento-bancos", () => ({ executarAcaoNoBanco: (_: unknown, executar: () => unknown) => executar() }));
vi.mock("@/compartilhado/limite-publico", () => ({ registrarTentativaPublica: vi.fn() }));
vi.mock("@/modulos/integracoes/whatsapp/configuracao", () => ({ botWhatsAppEstaHabilitado: d.habilitado }));
vi.mock("@/modulos/perfis/consultas", () => ({ obterPerfilPublicavelPorSlug: async () => ({ id: "perfil", slug: "studio", nomePublico: "Studio", categoria: "BARBEARIA", telefoneWhatsapp: "5579999999999", cidade: "Lagarto", estado: "SE", fusoHorario: "America/Maceio", biografia: null, fotoUrl: null, corDestaquePersonalizada: false, instagram: null, enderecoCompleto: null }) }));
import { obterPerfilPublicoAction } from "@/modulos/perfis/acoes";
import { ResumoPerfilPublico } from "@/modulos/perfis/componentes/perfil-publico";

describe("invariante histórica: WhatsApp público mantém contato direto sem bot", () => {
  beforeEach(() => { vi.resetAllMocks(); d.habilitado.mockReturnValue(true); });
  it.each([null, { estado: "DESCONECTADA", botAtivo: true }, { estado: "CONECTADA", botAtivo: false }])("integração %j mantém link e botão", async (integracao) => {
    d.integracao.mockResolvedValue(integracao);
    const resultado = await obterPerfilPublicoAction({ slug: "studio" });
    expect(resultado.sucesso).toBe(true);
    if (!resultado.sucesso) throw new Error(resultado.erro.mensagem);
    const url = new URL(resultado.dados.urlAtendimentoWhatsapp!);
    expect(url.origin + url.pathname).toBe("https://wa.me/5579999999999");
    expect(url.searchParams.get("text")).toContain("Gostaria de agendar");
    expect(renderToStaticMarkup(createElement(ResumoPerfilPublico, { perfil: resultado.dados, avaliacoes: [], turnstileSiteKey: null }))).toContain("Agendar pelo WhatsApp");
  });
  it("bot conectado usa o número da instância e código de ativação", async () => {
    d.integracao.mockResolvedValue({ estado: "CONECTADA", botAtivo: true, numeroConectado: "5579888888888", codigoAtivacaoPublico: "codigo-sintetico" });
    const resultado = await obterPerfilPublicoAction({ slug: "studio" });
    if (!resultado.sucesso) throw new Error(resultado.erro.mensagem);
    const url = new URL(resultado.dados.urlAtendimentoWhatsapp!);
    expect(url.pathname).toBe("/5579888888888");
    expect(url.searchParams.get("text")).toContain("AGENDAJA codigo-sintetico");
  });
});
