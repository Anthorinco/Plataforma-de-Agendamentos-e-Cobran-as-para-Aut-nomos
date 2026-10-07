import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({
  exigirPerfil: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  desconectar: vi.fn(),
  obterEstado: vi.fn(),
  botHabilitado: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/compartilhado/acesso-profissional", () => ({
  exigirPerfilProfissional: dependencias.exigirPerfil,
}));
vi.mock("@/compartilhado/prisma", () => ({
  obterPrisma: () => ({
    integracaoWhatsApp: {
      findUnique: dependencias.findUnique,
      update: dependencias.update,
      delete: dependencias.delete,
    },
  }),
}));
vi.mock("@/modulos/integracoes/whatsapp/cliente-evolution", () => ({
  ErroEvolution: class extends Error {
    constructor(public readonly codigo: string) {
      super(codigo);
    }
  },
  clienteEvolution: {
    desconectar: dependencias.desconectar,
    obterEstado: dependencias.obterEstado,
  },
}));
vi.mock("@/modulos/integracoes/whatsapp/configuracao", () => ({
  botWhatsAppEstaHabilitado: dependencias.botHabilitado,
  carregarConfiguracaoEvolution: vi.fn(),
}));

import {
  alterarBotWhatsAppAction,
  desconectarWhatsAppAction,
  iniciarConexaoWhatsAppAction,
  verificarConexaoWhatsAppAction,
} from "@/modulos/integracoes/whatsapp/acoes";
import { ErroEvolution } from "@/modulos/integracoes/whatsapp/cliente-evolution";

const integracao = {
  id: "integracao-1",
  perfilProfissionalId: "perfil-1",
  nomeInstancia: "instancia-1",
  numeroConectado: "5579999999999",
  codigoAtivacaoPublico: "codigo-publico",
  segredoWebhookHash: "a".repeat(64),
  estado: "CONECTADA" as const,
  botAtivo: false,
  ultimaVerificacaoEm: new Date("2026-08-21T12:00:00.000Z"),
  ultimoFuncionamentoEm: null,
  erroCodigo: null,
  riscoNumeroPessoalAceitoEm: new Date("2026-08-20T12:00:00.000Z"),
  criadoEm: new Date(),
  atualizadoEm: new Date(),
};

describe("Server Actions do WhatsApp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dependencias.exigirPerfil.mockResolvedValue({ id: "perfil-1" });
    dependencias.findUnique.mockResolvedValue(integracao);
    dependencias.update.mockImplementation(async ({ data }) => ({
      ...integracao,
      ...data,
    }));
    dependencias.delete.mockResolvedValue(integracao);
    dependencias.desconectar.mockResolvedValue(undefined);
    dependencias.botHabilitado.mockReturnValue(true);
  });

  it("não consulta usuário nem fornecedor sem o aceite obrigatório", async () => {
    const resultado = await iniciarConexaoWhatsAppAction({
      aceitouRiscosNumeroPessoal: false,
      metodo: "QR",
    });
    expect(resultado).toMatchObject({
      sucesso: false,
      erro: { codigo: "DADOS_INVALIDOS" },
    });
    expect(dependencias.exigirPerfil).not.toHaveBeenCalled();
  });

  it("rejeita número inválido antes de iniciar pareamento por código", async () => {
    const resultado = await iniciarConexaoWhatsAppAction({
      aceitouRiscosNumeroPessoal: true,
      metodo: "CODIGO",
      numero: "123",
    });
    expect(resultado).toMatchObject({ sucesso: false, erro: { codigo: "DADOS_INVALIDOS" } });
    expect(dependencias.exigirPerfil).not.toHaveBeenCalled();
  });

  it("só ativa o bot da integração pertencente ao perfil autenticado", async () => {
    const resultado = await alterarBotWhatsAppAction({ ativo: true });
    expect(resultado).toMatchObject({ sucesso: true, dados: { botAtivo: true } });
    expect(dependencias.findUnique).toHaveBeenCalledWith({
      where: { perfilProfissionalId: "perfil-1" },
    });
  });

  it("não apaga a integração local quando a Evolution falha ao desconectar", async () => {
    dependencias.desconectar.mockRejectedValue(new Error("indisponível"));
    const resultado = await desconectarWhatsAppAction();
    expect(resultado).toMatchObject({
      sucesso: false,
      erro: { codigo: "INTEGRACAO_INDISPONIVEL" },
    });
    expect(dependencias.delete).not.toHaveBeenCalled();
    expect(dependencias.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "integracao-1" },
        data: expect.objectContaining({ estado: "ERRO", botAtivo: false }),
      }),
    );
  });

  it("verifica conexão com sucesso e atualiza estado para CONECTADA quando a Evolution retorna open", async () => {
    dependencias.obterEstado.mockResolvedValue({
      estado: "open",
      numeroConectado: "5579999999999",
    });
    const resultado = await verificarConexaoWhatsAppAction();
    expect(resultado).toMatchObject({
      sucesso: true,
      dados: {
        estado: "CONECTADA",
        numeroMascarado: expect.any(String),
      },
    });
    expect(dependencias.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "integracao-1" },
        data: expect.objectContaining({ estado: "CONECTADA" }),
      }),
    );
  });

  it("marca como ERRO e preserva código quando a Evolution falha na verificação", async () => {
    dependencias.obterEstado.mockRejectedValue(new ErroEvolution("EVOLUTION_TIMEOUT"));
    const resultado = await verificarConexaoWhatsAppAction();
    expect(resultado).toMatchObject({
      sucesso: true,
      dados: {
        estado: "ERRO",
        erroCodigo: "EVOLUTION_TIMEOUT",
      },
    });
    expect(dependencias.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "integracao-1" },
        data: expect.objectContaining({
          estado: "ERRO",
          erroCodigo: "EVOLUTION_TIMEOUT",
        }),
      }),
    );
  });

  it("retorna DESCONECTADA quando o perfil não possui integração configurada", async () => {
    dependencias.findUnique.mockResolvedValue(null);
    const resultado = await verificarConexaoWhatsAppAction();
    expect(resultado).toMatchObject({
      sucesso: true,
      dados: {
        estado: "DESCONECTADA",
        numeroMascarado: null,
      },
    });
    expect(dependencias.obterEstado).not.toHaveBeenCalled();
  });
});
