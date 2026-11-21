import type { Metadata } from "next";
import { criarMetadadosPagina } from "@/compartilhado/seo";
import { EMAIL_SUPORTE, MAILTO_SUPORTE } from "@/compartilhado/suporte";

import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { obterEstadoCabecalhoPublico } from "@/componentes/publico/estado-cabecalho-publico";
import { RodapePublico } from "@/componentes/publico/rodape-publico";

export const metadata: Metadata = criarMetadadosPagina({
  caminho: "/privacidade",
  titulo: "Política de Privacidade",
  descricao:
    "Informações sobre a coleta, uso, tratamento e proteção de dados pessoais na plataforma agendaJá conforme a LGPD.",
});

export default async function PaginaPrivacidade() {
  const estadoCabecalho = await obterEstadoCabecalhoPublico();

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between">
      <CabecalhoPublico {...estadoCabecalho} />

      <main id="conteudo-principal" className="flex-1 py-12 sm:py-16 lg:py-20">
        <article className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <header className="border-b pb-8">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Política de Privacidade
            </h1>
            <p className="mt-4 text-sm text-muted-foreground">
              Conformidade com a Lei Geral de Proteção de Dados (LGPD - Lei nº
              13.709/2018) • Atualizado em 25 de setembro de 2026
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
                  1. Nosso Compromisso com sua Privacidade
                </a>
              </li>
              <li>
                <a
                  href="#secao-2"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  2. Dados Pessoais Coletados
                </a>
              </li>
              <li>
                <a
                  href="#secao-3"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  3. Finalidade do Tratamento dos Dados
                </a>
              </li>
              <li>
                <a
                  href="#secao-4"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  4. Compartilhamento Seguro de Informações
                </a>
              </li>
              <li>
                <a
                  href="#secao-5"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  5. Seus Direitos como Titular (LGPD)
                </a>
              </li>
              <li>
                <a
                  href="#secao-6"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  6. Contato com o Encarregado de Proteção de Dados (DPO)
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
                1. Nosso Compromisso com sua Privacidade
              </h2>
              <p>
                O <strong className="text-foreground">agendaJá</strong> valoriza
                e respeita a privacidade de todos os seus usuários
                (profissionais de barbearias e salões e clientes que realizam
                agendamentos). Esta Política de Privacidade explica de forma
                clara como tratamos e protegemos seus dados pessoais.
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-2"
                className="font-display text-xl font-bold text-foreground"
              >
                2. Dados Pessoais Coletados
              </h2>
              <p>
                Coletamos apenas as informações estritamente necessárias para a
                prestação dos nossos serviços de software:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong className="text-foreground">
                    Do Profissional de Barbearia ou Salão:
                  </strong>{" "}
                  Nome completo, endereço de e-mail, número de telefone
                  celular/WhatsApp, nome do negócio, tipo de negócio e
                  informações de catálogo de serviços e horários de trabalho.
                </li>
                <li>
                  <strong className="text-foreground">
                    Do Cliente que realiza o Agendamento:
                  </strong>{" "}
                  Nome, telefone para contato e horário reservado para a
                  prestação do atendimento.
                </li>
                <li>
                  <strong className="text-foreground">
                    Dados de Pagamento:
                  </strong>{" "}
                  O <strong className="text-foreground">agendaJá</strong> não
                  armazena números de cartão de crédito. Todas as transações
                  financeiras de assinatura são processadas diretamente pelo
                  gateway seguro de pagamentos{" "}
                  <strong className="text-foreground">Mercado Pago</strong>, em
                  conformidade com as normas internacionais de segurança
                  PCI-DSS.
                </li>
              </ul>
              <p>
                Nas páginas institucionais, se você aceitar métricas, usamos Google
                Analytics 4 e Microsoft Clarity para entender visitas e navegação.
                Essas ferramentas podem tratar endereço IP, identificadores em cookies,
                informações do dispositivo, páginas visitadas e interações. Não as
                carregamos no agendamento, nas reservas, na autenticação ou no painel.
                Você pode recusar ou alterar sua escolha em “Preferências de métricas”
                no rodapé. Ao revogar, encerramos a coleta com uma recarga da página e
                removemos cookies analíticos próprios que pudermos acessar.
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-3"
                className="font-display text-xl font-bold text-foreground"
              >
                3. Finalidade do Tratamento dos Dados
              </h2>
              <p>Os dados coletados são tratados exclusivamente para:</p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Permitir a criação e autenticação segura de contas de usuário.
                </li>
                <li>
                  Gerenciar o calendário de agendamentos e evitar conflitos de
                  horários.
                </li>
                <li>
                  Enviar notificações e lembretes automáticos sobre os horários
                  agendados.
                </li>
                <li>
                  Processar o faturamento das assinaturas via Mercado Pago.
                </li>
                <li>
                  Prestar suporte técnico e operacional quando solicitado.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-4"
                className="font-display text-xl font-bold text-foreground"
              >
                4. Compartilhamento Seguro de Informações
              </h2>
              <p>
                Não comercializamos nem compartilhamos dados pessoais com
                terceiros para fins publicitários. Os dados podem ser
                compartilhados com parceiros essenciais para a operação do
                software e, apenas após seu aceite, com os fornecedores de métricas:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong className="text-foreground">Mercado Pago:</strong>{" "}
                  Processamento seguro de pagamentos de assinaturas.
                </li>
                <li>
                  <strong className="text-foreground">Clerk:</strong> Gestão de
                  autenticação e proteção de credenciais.
                </li>
                <li>
                  <strong className="text-foreground">Neon:</strong>{" "}
                  Armazenamento criptografado de banco de dados PostgreSQL.
                </li>
                <li>
                  <strong className="text-foreground">Resend:</strong> Envio de
                  e-mails transacionais e notificações de sistema.
                </li>
                <li><strong className="text-foreground">Google Analytics 4 e Microsoft Clarity:</strong> análise opcional da navegação nas páginas institucionais.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-5"
                className="font-display text-xl font-bold text-foreground"
              >
                5. Seus Direitos como Titular (LGPD)
              </h2>
              <p>
                De acordo com o Artigo 18 da LGPD, você tem o direito de
                solicitar a qualquer momento:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Confirmação da existência de tratamento e acesso aos seus
                  dados.
                </li>
                <li>
                  Correção de dados incompletos, inexatos ou desatualizados.
                </li>
                <li>
                  Eliminação e exclusão definitiva de dados pessoais tratados
                  com seu consentimento.
                </li>
                <li>Revogação do consentimento concedido anteriormente.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-6"
                className="font-display text-xl font-bold text-foreground"
              >
                6. Contato com o Encarregado de Proteção de Dados (DPO)
              </h2>
              <p>
                Para exercer qualquer dos seus direitos ou sanar dúvidas sobre
                nossa política de privacidade, envie um e-mail para nosso canal
                oficial de privacidade:{" "}
                <a
                  href={MAILTO_SUPORTE}
                  className="text-primary hover:underline"
                >
                  {EMAIL_SUPORTE}
                </a>
                . Responderemos à sua solicitação em até 2 (dois) dias úteis.
              </p>
            </section>
          </div>
        </article>
      </main>

      <RodapePublico />
    </div>
  );
}
