import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/painel",
}));
vi.mock("@clerk/nextjs", () => ({
  Show: ({ children }: { children: ReactNode }) => children,
  UserButton: () => createElement("span", null, "Conta"),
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
  iniciarCheckoutAssinaturaAction: vi.fn(),
}));
vi.mock("@/modulos/integracoes/whatsapp/acoes", () => ({
  alterarBotWhatsAppAction: vi.fn(),
  desconectarWhatsAppAction: vi.fn(),
  iniciarConexaoWhatsAppAction: vi.fn(),
  verificarConexaoWhatsAppAction: vi.fn(),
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
import { CenaHeroViva } from "@/componentes/landing/cena-hero-viva";
import { DemonstracaoJornada } from "@/componentes/landing/demonstracao-jornada";
import { FaqHome } from "@/componentes/landing/faq-home";
import { MovimentoHome } from "@/componentes/landing/movimento-home";
import { PreviaPainelMobile } from "@/componentes/landing/previa-painel-mobile";
import { Marca } from "@/componentes/marca";
import { NavegacaoPainel } from "@/componentes/painel/navegacao-painel";
import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { RodapePublico } from "@/componentes/publico/rodape-publico";
import { GerenciarIntegracoes } from "@/modulos/integracoes/componentes/gerenciar-integracoes";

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
    cobrancaMercadoPago: estado === "ATIVA" || estado === "PAGAMENTO_ATRASADO" || estado === "CANCELAMENTO_AGENDADO",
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

    expect(html).toContain("Apresentação");
    expect(html).toContain("Contato e pagamento");
    expect(html).toContain("Regras da agenda");
    expect(html).toContain('name="cep"');
    expect(html).toContain('<details id="regras-agenda"');
    expect(html).toContain('name="instrucoesCobrancaExterna"');
    expect(html).toContain('href="/painel/servicos"');
    expect(html).toContain('href="/painel/agenda?aba=horarios"');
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
    expect(bloqueios).toContain('type="date"');
    expect(bloqueios).toContain('aria-label="Horário de início (24 horas)"');
    expect(bloqueios).toContain('aria-label="Horário de término (24 horas)"');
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

    expect(html).toContain("Escolha um ou mais serviços");
    expect(html).not.toContain("Confirmar e solicitar reserva");
  });

  it.each<[EstadoAssinatura, string]>([
    ["TESTE_ATIVO", "Teste gratuito"],
    ["ATIVA", "Plano ativo"],
    ["PAGAMENTO_ATRASADO", "Pagamento pendente"],
    ["CANCELAMENTO_AGENDADO", "Cancelamento agendado"],
    ["INATIVA", "Plano inativo"],
  ])("representa a assinatura %s", (estado, rotulo) => {
    const html = renderToStaticMarkup(
      createElement(PainelAssinatura, {
        assinatura: criarAssinatura(estado),
      }),
    );

    expect(html).toContain(rotulo);
  });

  it("exibe o preço mensal em centavos sem prometer automações", () => {
    const html = renderToStaticMarkup(
      createElement(PainelAssinatura, {
        assinatura: criarAssinatura("INATIVA"),
        ofertaNovaAtiva: false,
      }),
    );

    expect(html).toContain("R$\u00a039,90");
    expect(html).toContain("A contratação estará disponível");
    expect(html).not.toContain("Assinar plano mensal");
    expect(html).not.toContain("Trimestral");
    expect(html).not.toContain("Anual");
    expect(html).toContain("conferência do profissional");
    expect(html).not.toContain("Cobrança automática");
    expect(html).not.toContain("Bot oficial");
  });

  it("mostra cobrança mensal e anual com total anual explícito", () => {
    const html = renderToStaticMarkup(
      createElement(PainelAssinatura, {
        assinatura: criarAssinatura("INATIVA"),
        ofertaNovaAtiva: true,
      }),
    );

    expect(html).toContain("R$\u00a039,90");
    expect(html).toContain("R$\u00a0358,80");
    expect(html).toContain("Assinar mensal");
    expect(html).toContain("Assinar anual");
  });

  it("não oferece cancelamento de cobrança para acesso vitalício sem Mercado Pago", () => {
    const html = renderToStaticMarkup(createElement(PainelAssinatura, {
      assinatura: { ...criarAssinatura("ATIVA"), cobrancaMercadoPago: false, fimPeriodoAtual: "2099-01-01T00:00:00Z" },
      ofertaNovaAtiva: true,
    }));
    expect(html).not.toContain("Cancelar renovação");
    expect(html).not.toContain("Abrir portal");
    expect(html).not.toContain("Assinar mensal");
  });

  it.each(["ATIVA", "PAGAMENTO_ATRASADO", "CANCELAMENTO_AGENDADO"] as const)(
    "mostra a ação adequada para %s sem oferecer outra assinatura",
    (estado) => {
      const html = renderToStaticMarkup(
        createElement(PainelAssinatura, {
          assinatura: criarAssinatura(estado),
          ofertaNovaAtiva: true,
        }),
      );
      expect(html).not.toContain("Assinar plano mensal");
      expect(html).toContain(
        estado === "PAGAMENTO_ATRASADO"
          ? "Verifique o pagamento"
          : estado === "CANCELAMENTO_AGENDADO"
            ? "A renovação já foi cancelada"
            : "Cancelar renovação",
      );
      if (estado === "CANCELAMENTO_AGENDADO") {
        expect(html).toContain("Acesso até");
        expect(html).not.toContain("Próxima renovação");
      }
    },
  );

  it("mantém exatamente os destinos principais na navegação móvel", () => {
    const html = renderToStaticMarkup(createElement(NavegacaoPainel));
    const conteudoMovel = html.match(
      /<nav[^>]+aria-label="Painel móvel"[^>]*>([\s\S]*?)<\/nav>/,
    )?.[1];

    expect(conteudoMovel).toBeDefined();
    expect([...conteudoMovel!.matchAll(/href="([^"]+)"/g)].map((link) => link[1])).toEqual([
      "/painel", "/painel/agenda", "/painel/servicos", "/painel/equipe", "/painel/clientes", "/painel/perfil", "/painel/assinatura",
    ]);
    expect(conteudoMovel).not.toContain("Integrações");
  });

  it("expõe um único nome acessível e exato para a marca", () => {
    const html = renderToStaticMarkup(createElement(Marca));

    expect(html).toContain('aria-label="agendaJá"');
    expect(html).toContain('translate="no"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toMatch(/<img|<svg/);
    expect(html).not.toContain("AgendaJá");
  });

  it("exige o aviso de privacidade antes de conectar o WhatsApp", () => {
    const html = renderToStaticMarkup(
      createElement(GerenciarIntegracoes, {
        statusInicial: {
          estado: "DESCONECTADA",
          temIntegracao: false,
          botAtivo: false,
          numeroMascarado: null,
          ultimaVerificacaoEm: null,
          riscoNumeroPessoalAceitoEm: null,
          erroCodigo: null,
        },
      }),
    );

    expect(html).toContain("Leia antes de conectar um número");
    expect(html).toContain("Li e entendi");
    expect(html).toContain("número exclusivo de trabalho");
    expect(html).toContain("menos de 100 clientes no mês");
    expect(html).toContain("Gerar QR Code");
    expect(html).toContain("Código de pareamento");
    expect(html).not.toContain("Google Agenda");
    expect(html).not.toContain("100% automático");
  });

  it("renderiza controles de bot e verificação quando o WhatsApp está conectado", () => {
    const html = renderToStaticMarkup(
      createElement(GerenciarIntegracoes, {
        statusInicial: {
          estado: "CONECTADA",
          temIntegracao: true,
          botAtivo: true,
          numeroMascarado: "+55 (79) 9****-9999",
          ultimaVerificacaoEm: "2026-09-08T12:00:00.000Z",
          riscoNumeroPessoalAceitoEm: "2026-09-08T11:00:00.000Z",
          erroCodigo: null,
        },
      }),
    );

    expect(html).toContain("Conectado");
    expect(html).toContain("Bot de atendimento");
    expect(html).toContain("+55 (79) 9****-9999");
    expect(html).toContain("Verificar conexão");
    expect(html).toContain("Desconectar");
    expect(html).not.toContain("Gerar QR Code");
    expect(html).not.toContain("Li e entendi");
  });

  it("exibe alerta visual quando a integração com WhatsApp está em estado de erro", () => {
    const html = renderToStaticMarkup(
      createElement(GerenciarIntegracoes, {
        statusInicial: {
          estado: "ERRO",
          temIntegracao: true,
          botAtivo: false,
          numeroMascarado: null,
          ultimaVerificacaoEm: "2026-09-08T12:00:00.000Z",
          riscoNumeroPessoalAceitoEm: "2026-09-08T11:00:00.000Z",
          erroCodigo: "EVOLUTION_TIMEOUT",
        },
      }),
    );

    expect(html).toContain("Verificação necessária");
    expect(html).toContain("A conexão precisa de verificação");
    expect(html).toContain("Verificar conexão");
    expect(html).toContain("Encerrar tentativa");
  });

  it("renderiza o palco de motion da home e a jornada interativa sem quebrar SSR", () => {
    const html = renderToStaticMarkup(
      createElement(
        MovimentoHome,
        null,
        createElement(CenaHeroViva, null, createElement("div", null, "Cena")),
        createElement(DemonstracaoJornada, {
          etapas: [
            {
              titulo: "Mostre o que você atende",
              descricao: "Cadastre cada serviço com clareza.",
            },
            {
              titulo: "O cliente escolhe um horário",
              descricao: "Compartilhe seu perfil.",
            },
            {
              titulo: "Você confere e confirma",
              descricao: "Decida se confirma a reserva.",
            },
          ],
        }),
      ),
    );

    expect(html).toContain("data-home-motion");
    expect(html).toContain("data-home-barra-progresso");
    expect(html).toContain("Catálogo público de serviços");
    expect(html).toContain("01 · Serviços");
    expect(html).toContain("Do primeiro interesse ao horário confirmado.");
    expect(html).toContain("Mostre o que você atende");
    expect(html).toContain("Sinal Pix: R$ 30,00");
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-pressed="true"');
  });

  it("controla exibição do diretório e estado autenticado no cabeçalho público sem Clerk client", () => {
    const htmlPadrao = renderToStaticMarkup(createElement(CabecalhoPublico));
    expect(htmlPadrao).not.toContain("Barbearias e salões");
    expect(htmlPadrao).not.toContain("/profissionais");
    expect(htmlPadrao).toContain("Entrar");
    expect(htmlPadrao).toContain("Criar meu perfil grátis");
    expect(htmlPadrao).toContain("Criar perfil");

    const htmlComDiretorio = renderToStaticMarkup(
      createElement(CabecalhoPublico, {
        autenticado: false,
        exibirDiretorio: true,
      }),
    );
    expect(htmlComDiretorio).toContain("Barbearias e salões");
    expect(htmlComDiretorio).toContain('href="/profissionais"');

    const htmlAutenticado = renderToStaticMarkup(
      createElement(CabecalhoPublico, {
        autenticado: true,
        exibirDiretorio: false,
      }),
    );
    expect(htmlAutenticado).toContain("Abrir painel");
    expect(htmlAutenticado).not.toContain(">Entrar<");
  });

  it("renderiza prévia móvel interativa sem duplicar nome da dona nem cortar abas", () => {
    const html = renderToStaticMarkup(createElement(PreviaPainelMobile));
    expect(html).toContain("Lucas Ferreira");
    expect(html).toContain("Camila Rocha");
    expect(html).toContain("Rafael Nunes");
    expect(html).toContain("Confirmar");
    expect(html).toContain("Recusar");
    expect(html).not.toContain("Design de sobrancelhas");
    expect(html).not.toContain(">Plano<");
  });

  it("renderiza FAQ da home e rodapé com ortografia e links padronizados", () => {
    const htmlFaq = renderToStaticMarkup(createElement(FaqHome));
    expect(htmlFaq).toContain('id="duvidas"');
    expect(htmlFaq).toContain("Dúvidas frequentes");
    expect(htmlFaq.match(/<details/g)?.length).toBe(6);

    const htmlRodape = renderToStaticMarkup(createElement(RodapePublico));
    expect(htmlRodape).toContain("Seg a sex, 09h às 18h (horário de Brasília)");
    expect(htmlRodape).not.toContain("Seg à Sex");
    expect(htmlRodape).not.toContain("(BRT)");
    expect(htmlRodape).toContain("Dúvidas frequentes");
    expect(htmlRodape).toContain("Plano e preço");
  });
});
