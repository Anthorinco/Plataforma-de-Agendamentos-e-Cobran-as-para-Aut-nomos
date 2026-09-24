import { describe, expect, it } from "vitest";

import type { ResultadoAction } from "@/compartilhado/contratos-action";
import { resolverContextoPainel } from "@/componentes/painel/contexto-painel";
import type { AssinaturaDTO } from "@/modulos/assinaturas/contratos";
import type { PerfilProfissionalDTO } from "@/modulos/perfis/contratos";

const erroPerfil = {
  codigo: "ERRO_INTERNO" as const,
  mensagem: "Perfil indisponível.",
  campos: [],
};

const perfil: PerfilProfissionalDTO = {
  id: "perfil-1",
  slug: "barbearia-do-joao",
  nomePublico: "Barbearia do João",
  categoria: "BARBEARIA",
  biografia: null,
  fotoUrl: null,
  corDestaque: null,
  telefoneWhatsapp: "82999999999",
  instagram: null,
  enderecoCompleto: null,
  instrucoesCobrancaExterna: null,
  cidade: "Maceió",
  estado: "AL",
  fusoHorario: "America/Maceio",
  antecedenciaMinimaMinutos: 60,
  janelaAgendamentoDias: 30,
  visivelNoDiretorio: false,
  pendencias: [],
};

function assinatura(somenteLeitura: boolean): AssinaturaDTO {
  return {
    estado: somenteLeitura ? "INATIVA" : "ATIVA",
    inicioTeste: "2026-08-01T03:00:00.000Z",
    fimTeste: "2026-08-15T03:00:00.000Z",
    fimPeriodoAtual: null,
    cobrancaMercadoPago: false,
    fusoHorario: "America/Maceio",
    receberNovasReservas: !somenteLeitura,
    somenteLeitura,
  };
}

describe("contexto das páginas do painel", () => {
  it("transforma falha de perfil em erro bloqueante", () => {
    expect(
      resolverContextoPainel({
        perfil: { sucesso: false, erro: erroPerfil },
      }),
    ).toEqual({ estado: "ERRO", origem: "PERFIL", erro: erroPerfil });
  });

  it("permite criar o primeiro perfil sem exigir assinatura", () => {
    expect(
      resolverContextoPainel({
        perfil: { sucesso: true, dados: null },
      }),
    ).toEqual({ estado: "SEM_PERFIL" });
  });

  it("transforma falha de assinatura em erro bloqueante", () => {
    const falhaAssinatura: ResultadoAction<AssinaturaDTO> = {
      sucesso: false,
      erro: {
        codigo: "INTEGRACAO_INDISPONIVEL",
        mensagem: "Assinatura indisponível.",
        campos: [],
      },
    };

    expect(
      resolverContextoPainel({
        perfil: { sucesso: true, dados: perfil },
        assinatura: falhaAssinatura,
      }),
    ).toMatchObject({
      estado: "ERRO",
      origem: "ASSINATURA",
      erro: falhaAssinatura.erro,
    });
  });

  it.each([false, true])(
    "propaga somenteLeitura=%s quando perfil e assinatura estão prontos",
    (somenteLeitura) => {
      expect(
        resolverContextoPainel({
          perfil: { sucesso: true, dados: perfil },
          assinatura: {
            sucesso: true,
            dados: assinatura(somenteLeitura),
          },
        }),
      ).toMatchObject({
        estado: "PRONTO",
        perfil,
        somenteLeitura,
      });
    },
  );
});
