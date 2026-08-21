import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/modulos/perfis/acoes", () => ({
  salvarPerfilProfissionalAction: vi.fn(),
}));
vi.mock("@/modulos/servicos/acoes", () => ({
  alterarStatusServicoAction: vi.fn(),
  salvarServicoAction: vi.fn(),
}));
vi.mock("@/modulos/agenda/acoes", () => ({
  calcularHorariosDisponiveisAction: vi.fn(),
  criarBloqueioAgendaAction: vi.fn(),
  criarReservaAction: vi.fn(),
  removerBloqueioAgendaAction: vi.fn(),
  salvarGradeSemanalAction: vi.fn(),
}));
vi.mock("@/modulos/assinaturas/acoes", () => ({
  abrirPortalAssinaturaAction: vi.fn(),
  iniciarCheckoutAssinaturaAction: vi.fn(),
}));

import { EditorBloqueios } from "@/modulos/agenda/componentes/editor-bloqueios";
import { EditorGrade } from "@/modulos/agenda/componentes/editor-grade";
import { FluxoReserva } from "@/modulos/agenda/componentes/fluxo-reserva";
import { PainelAssinatura } from "@/modulos/assinaturas/componentes/painel-assinatura";
import type {
  AssinaturaDTO,
  EstadoAssinatura,
} from "@/modulos/assinaturas/contratos";
import { FormularioPerfil } from "@/modulos/perfis/componentes/formulario-perfil";
import { GerenciadorServicos } from "@/modulos/servicos/componentes/gerenciador-servicos";
import type { ServicoDTO } from "@/modulos/servicos/contratos";

const servico: ServicoDTO = {
  id: "servico-1",
  nome: "Corte",
  descricao: "Corte masculino",
  duracaoMinutos: 60,
  intervaloAposMinutos: 10,
  precoCentavos: 5_000,
  regraCobranca: "PRESENCIAL",
  valorSinalCentavos: null,
  tipoLocal: "ENDERECO_FIXO",
  ativo: true,
};

function criarAssinatura(estado: EstadoAssinatura): AssinaturaDTO {
  const somenteLeitura =
    estado === "INATIVA" || estado === "PAGAMENTO_ATRASADO";
  return {
    estado,
    inicioTeste: "2026-08-01T03:00:00.000Z",
    fimTeste: "2026-08-15T03:00:00.000Z",
    fimPeriodoAtual: "2026-09-01T03:00:00.000Z",
    fusoHorario: "America/Maceio",
    receberNovasReservas: !somenteLeitura,
    somenteLeitura,
  };
}

describe("estados iniciais dos módulos visuais", () => {
  it("separa identidade, contato e regras no perfil", () => {
    const html = renderToStaticMarkup(
      createElement(FormularioPerfil, { perfil: null }),
    );

    expect(html).toContain("Identidade e Apresentação");
    expect(html).toContain("Contato, Localização e Pagamento");
    expect(html).toContain("Regras da Agenda e Horários");
    expect(html).toContain('name="cep"');
  });

  it("mantém a lista de serviços consultável em somente leitura", () => {
    const html = renderToStaticMarkup(
      createElement(GerenciadorServicos, {
        iniciais: [servico],
        somenteLeitura: true,
      }),
    );

    expect(html).toContain("Corte");
    expect(html).toContain("Pagamento presencial");
    expect(html).toContain("disabled");
  });

  it("renderiza grade e bloqueios sem depender do fuso do dispositivo", () => {
    const grade = renderToStaticMarkup(
      createElement(EditorGrade, {
        gradeInicial: {
          janelas: [
            {
              id: "janela-1",
              diaDaSemana: 1,
              inicioMinutos: 540,
              fimMinutos: 1_080,
            },
          ],
        },
        somenteLeitura: false,
      }),
    );
    const bloqueios = renderToStaticMarkup(
      createElement(EditorBloqueios, {
        bloqueiosIniciais: [],
        somenteLeitura: false,
        fusoHorario: "America/Maceio",
      }),
    );

    expect(grade).toContain('value="09:00"');
    expect(grade).toContain('value="18:00"');
    expect(bloqueios).toContain('type="datetime-local"');
    expect(bloqueios).toContain("Nenhum bloqueio nesta semana");
  });

  it("inicia a reserva somente na escolha de serviços", () => {
    const html = renderToStaticMarkup(
      createElement(FluxoReserva, {
        perfilSlug: "barbearia-do-joao",
        fusoHorario: "America/Maceio",
        servicos: [servico],
      }),
    );

    expect(html).toContain("Selecione o serviço que deseja");
    expect(html).not.toContain("Confirmar e solicitar reserva");
  });

  it.each<[EstadoAssinatura, string]>([
    ["TESTE_ATIVO", "Período de Teste Grátis"],
    ["ATIVA", "Plano Ativo"],
    ["PAGAMENTO_ATRASADO", "Pagamento Pendente"],
    ["CANCELAMENTO_AGENDADO", "Cancelamento Agendado"],
    ["INATIVA", "Plano Inativo"],
  ])("representa a assinatura %s", (estado, rotulo) => {
    const html = renderToStaticMarkup(
      createElement(PainelAssinatura, {
        assinatura: criarAssinatura(estado),
      }),
    );

    expect(html).toContain(rotulo);
  });
});
