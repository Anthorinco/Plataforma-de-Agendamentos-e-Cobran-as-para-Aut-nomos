import type { Metadata } from "next";
import { criarMetadadosPagina } from "@/compartilhado/seo";
import { EMAIL_SUPORTE, MAILTO_SUPORTE } from "@/compartilhado/suporte";

import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { obterEstadoCabecalhoPublico } from "@/componentes/publico/estado-cabecalho-publico";
import { RodapePublico } from "@/componentes/publico/rodape-publico";

export const metadata: Metadata = criarMetadadosPagina({
  caminho: "/termos",
  titulo: "Termos de Uso",
  descricao:
    "Termos e condições gerais de contratação e uso do software de agendamento agendaJá.",
});

export default async function PaginaTermosDeUso() {
  const estadoCabecalho = await obterEstadoCabecalhoPublico();

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between">
      <CabecalhoPublico {...estadoCabecalho} />

      <main id="conteudo-principal" className="flex-1 py-12 sm:py-16 lg:py-20">
        <article className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <header className="border-b pb-8">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Termos de Uso
            </h1>
            <p className="mt-4 text-sm text-muted-foreground">
              Última atualização: 16 de setembro de 2026
            </p>
          </header>
          <nav
            aria-label="Nesta página"
            className="mt-6 rounded-lg border bg-muted/20 p-5"
          >
            <p className="mb-2 text-sm font-semibold">Nesta página</p>
            <ol className="grid gap-x-6 sm:grid-cols-2">
              <li>
                <a
                  href="#secao-1"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  1. Identificação e Aceitação dos Termos
                </a>
              </li>
              <li>
                <a
                  href="#secao-2"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  2. Descrição e Objeto do Serviço (SaaS)
                </a>
              </li>
              <li>
                <a
                  href="#secao-3"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  3. Cadastro, Conta e Segurança
                </a>
              </li>
              <li>
                <a
                  href="#secao-4"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  4. Planos, Assinaturas e Pagamento
                </a>
              </li>
              <li>
                <a
                  href="#secao-5"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  5. Cancelamento e Direito de Arrependimento
                </a>
              </li>
              <li>
                <a
                  href="#secao-6"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  6. Responsabilidades e Limitações
                </a>
              </li>
              <li>
                <a
                  href="#secao-7"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  7. Contato e Foro
                </a>
              </li>
            </ol>
          </nav>

          <div className="mt-8 space-y-8 text-base leading-relaxed text-muted-foreground">
            <section className="space-y-3">
              <h2
                id="secao-1"
                className="font-display text-xl font-bold text-foreground"
              >
                1. Identificação e Aceitação dos Termos
              </h2>
              <p>
                Bem-vindo ao{" "}
                <strong className="text-foreground">agendaJá</strong>. Ao
                acessar nossa plataforma ou assinar nossos serviços de software
                como serviço (SaaS), você declara ter lido, compreendido e
                concordado expressamente com todos os termos e condições aqui
                estabelecidos.
              </p>
              <p>
                Se você não concordar com qualquer disposição destes Termos de
                Uso, solicitamos que não utilize nossos serviços.
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-2"
                className="font-display text-xl font-bold text-foreground"
              >
                2. Descrição e Objeto do Serviço (SaaS)
              </h2>
              <p>
                O <strong className="text-foreground">agendaJá</strong> é uma
                plataforma digital que disponibiliza ferramentas online para
                organização de agenda, exibição de catálogo de serviços,
                marcação de horários e acompanhamento de reservas para
                barbearias e salões de beleza.
              </p>
              <p>
                A plataforma opera exclusivamente como provedora de tecnologia e
                software (SaaS). O{" "}
                <strong className="text-foreground">agendaJá</strong> não presta
                os serviços finais agendados pelos clientes, nem atua como
                intermediário financeiro nas cobranças diretas entre o
                profissional e seus respectivos clientes.
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-3"
                className="font-display text-xl font-bold text-foreground"
              >
                3. Cadastro, Conta e Segurança
              </h2>
              <p>
                Para usufruir dos recursos do sistema, o profissional deve se
                cadastrar fornecendo informações verídicas, completas e
                atualizadas. A segurança da senha e o acesso à conta são de
                responsabilidade exclusiva do usuário.
              </p>
              <p>
                É vedado o compartilhamento de credenciais com terceiros ou a
                utilização da plataforma para finalidades ilícitas, fraudulentas
                ou em desacordo com a legislação brasileira vigente.
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-4"
                className="font-display text-xl font-bold text-foreground"
              >
                4. Planos, Assinaturas e Pagamento
              </h2>
              <p>
                O acesso aos recursos profissionais da plataforma é
                disponibilizado mediante o pagamento de uma assinatura
                recorrente no valor e na periodicidade escolhidos na seção de
                preços: mensal ou anual.
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong className="text-foreground">
                    Processamento de Pagamento:
                  </strong>{" "}
                  Todas as transações de assinatura são processadas com
                  criptografia de ponta a ponta pela instituição de pagamento{" "}
                  <strong className="text-foreground">Mercado Pago</strong>.
                </li>
                <li>
                  <strong className="text-foreground">
                    Cobrança Recorrente:
                  </strong>{" "}
                  O plano mensal é cobrado a cada mês. O plano anual é cobrado
                  antecipadamente por 12 meses. Ambos renovam automaticamente
                  ao fim do período escolhido, até que o usuário cancele a
                  renovação.
                </li>
                <li>
                  <strong className="text-foreground">Transparência:</strong>{" "}
                  Não há cobrança de taxas ocultas ou comissões sobre os
                  atendimentos que você realizar com seus clientes.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-5"
                className="font-display text-xl font-bold text-foreground"
              >
                5. Cancelamento e Direito de Arrependimento
              </h2>
              <p>
                O usuário tem a liberdade de cancelar sua assinatura a qualquer
                momento, sem necessidade de aviso prévio ou incidência de multas
                contratuais, diretamente pelo painel de controle do usuário
                com um único clique.
              </p>
              <p>
                O cancelamento interrompe a próxima renovação. O acesso continua
                até o fim do período já pago, seja mensal ou anual.
              </p>
              <p>
                Nos termos do Artigo 49 do Código de Defesa do Consumidor, na
                primeira contratação do serviço, o usuário pode exercer o
                direito de arrependimento em até 7 (sete) dias corridos,
                solicitando o reembolso integral dos valores pagos. Para maiores
                detalhes, consulte nossa{" "}
                <strong className="text-foreground">
                  Política de Cancelamento e Reembolso
                </strong>
                .
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-6"
                className="font-display text-xl font-bold text-foreground"
              >
                6. Responsabilidades e Limitações
              </h2>
              <p>
                O profissional da barbearia ou do salão é responsável pelos preços
                praticados, cumprimento dos horários agendados, qualidade dos
                serviços prestados e verificação de recebimentos em suas contas
                particulares.
              </p>
              <p>
                O <strong className="text-foreground">agendaJá</strong> emprega
                as melhores práticas de disponibilidade e segurança cibernética,
                mas não se responsabiliza por falhas de conectividade de
                operadoras de telecomunicação ou indisponibilidades temporárias
                decorrentes de manutenção preventiva programada.
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-7"
                className="font-display text-xl font-bold text-foreground"
              >
                7. Contato e Foro
              </h2>
              <p>
                Para dúvidas, esclarecimentos ou notificações referentes a estes
                Termos de Uso, entre em contato pelo e-mail{" "}
                <a
                  href={MAILTO_SUPORTE}
                  className="text-primary hover:underline"
                >
                  {EMAIL_SUPORTE}
                </a>
                .
              </p>
              <p>
                Fica eleito o Foro da Comarca de residência do usuário ou da
                sede da operadora da plataforma para dirimir quaisquer
                controvérsias oriundas destes Termos, aplicando-se a legislação
                da República Federativa do Brasil.
              </p>
            </section>
          </div>
        </article>
      </main>

      <RodapePublico />
    </div>
  );
}
