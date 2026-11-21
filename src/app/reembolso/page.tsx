import { CheckCircle2Icon, RotateCcwIcon, ShieldCheckIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { criarMetadadosPagina } from "@/compartilhado/seo";
import {
  EMAIL_SUPORTE,
  HORARIO_SUPORTE_COMPLETO,
  MAILTO_SUPORTE,
} from "@/compartilhado/suporte";

import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { obterEstadoCabecalhoPublico } from "@/componentes/publico/estado-cabecalho-publico";
import { RodapePublico } from "@/componentes/publico/rodape-publico";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";

export const metadata: Metadata = criarMetadadosPagina({
  caminho: "/reembolso",
  titulo: "Política de Cancelamento e Reembolso",
  descricao:
    "Conheça as regras de cancelamento e a política de reembolso com prazo de 7 dias da agendaJá.",
});

export default async function PaginaReembolso() {
  const estadoCabecalho = await obterEstadoCabecalhoPublico();

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between">
      <CabecalhoPublico {...estadoCabecalho} />

      <main id="conteudo-principal" className="flex-1 py-12 sm:py-16 lg:py-20">
        <article className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <header className="border-b pb-8">
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <RotateCcwIcon className="size-5" aria-hidden="true" />
              <span>Transparência Financeira</span>
            </div>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Política de Cancelamento e Reembolso
            </h1>
            <p className="mt-4 text-sm text-muted-foreground">
              Válido para todas as assinaturas do software agendaJá • Atualizado
              em 16 de setembro de 2026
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
                  1. Direito de Arrependimento e Reembolso (7 Dias)
                </a>
              </li>
              <li>
                <a
                  href="#secao-2"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  2. Cancelamento da Assinatura
                </a>
              </li>
              <li>
                <a
                  href="#secao-3"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  3. Acesso após o Cancelamento
                </a>
              </li>
              <li>
                <a
                  href="#secao-4"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  4. Como Funciona o Estorno Financeiro
                </a>
              </li>
              <li>
                <a
                  href="#secao-5"
                  className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  5. Resolução Direta e Contato
                </a>
              </li>
            </ol>
          </nav>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <Card className="border-primary/20 bg-primary/5">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
                  <ShieldCheckIcon
                    className="size-5 text-primary"
                    aria-hidden="true"
                  />
                  Garantia de 7 Dias
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm leading-relaxed text-muted-foreground">
                Direito de arrependimento integral nos primeiros 7 dias da
                assinatura inicial (Artigo 49 do CDC), sem burocracia ou
                justificativa.
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
                  <CheckCircle2Icon
                    className="size-5 text-primary"
                    aria-hidden="true"
                  />
                Renovação sob seu controle
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm leading-relaxed text-muted-foreground">
                Cancele a próxima renovação pelo portal de cobrança, acessível
                no seu painel. O acesso segue até o fim do período pago.
              </CardContent>
            </Card>
          </div>

          <div className="mt-10 space-y-8 text-base leading-relaxed text-muted-foreground">
            <section className="space-y-3">
              <h2
                id="secao-1"
                className="font-display text-xl font-bold text-foreground"
              >
                1. Direito de Arrependimento e Reembolso (7 Dias)
              </h2>
              <p>
                Em total conformidade com o Artigo 49 do Código de Defesa do
                Consumidor (CDC), você tem até{" "}
                <strong className="text-foreground">
                  7 (sete) dias corridos
                </strong>{" "}
                a partir da data da contratação inicial da sua assinatura para
                solicitar o cancelamento e estorno de 100% do valor pago.
              </p>
              <p>
                Para exercer esse direito, basta enviar um e-mail para{" "}
                <a
                  href={MAILTO_SUPORTE}
                  className="text-primary font-medium hover:underline"
                >
                  {EMAIL_SUPORTE}
                </a>{" "}
                com o assunto{" "}
                <em className="text-foreground">
                  &quot;Solicitação de Reembolso - 7 Dias&quot;
                </em>{" "}
                e o e-mail cadastrado na conta. O reembolso será processado
                pelo Mercado Pago no meio de pagamento utilizado na contratação.
                Confirmaremos o andamento por e-mail; o prazo para o crédito
                aparecer depende do meio de pagamento e da instituição emissora.
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-2"
                className="font-display text-xl font-bold text-foreground"
              >
                2. Cancelamento da Assinatura
              </h2>
              <p>
                A assinatura do{" "}
                <strong className="text-foreground">agendaJá Pro</strong> não
                possui multa para interromper a próxima renovação. O mensal é
                cobrado a cada mês; o anual é pago antecipadamente por 12 meses.
                Você pode cancelar a renovação automática a qualquer momento:
              </p>
              <ol className="list-decimal pl-5 space-y-2">
                <li>
                  Acesse o seu{" "}
                  <strong className="text-foreground">Painel</strong> na
                  plataforma.
                </li>
                <li>
                  Navegue até a seção{" "}
                  <strong className="text-foreground">Assinatura</strong> no
                  menu lateral.
                </li>
                <li>
                  Clique em{" "}
                  <strong className="text-foreground">
                    Cancelar renovação do plano
                  </strong>
                  .
                </li>
                <li>
                  Confirme a solicitação de cancelamento no próprio painel.
                </li>
              </ol>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-3"
                className="font-display text-xl font-bold text-foreground"
              >
                3. Acesso após o Cancelamento
              </h2>
              <p>
                Ao cancelar uma assinatura ativa,{" "}
                <strong className="text-foreground">
                  você continuará com acesso total e irrestrito
                </strong>{" "}
                a todos os recursos do plano até o fim do período já pago,
                mensal ou anual. Nenhuma nova cobrança será realizada após a
                data de expiração do período vigente.
              </p>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-4"
                className="font-display text-xl font-bold text-foreground"
              >
                4. Como Funciona o Estorno Financeiro
              </h2>
              <p>Quando um pedido de reembolso é aprovado:</p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Nossa equipe solicita a devolução do pagamento pelo{" "}
                  <strong className="text-foreground">Mercado Pago</strong> e
                  informa o andamento por e-mail.
                </li>
                <li>
                  O crédito volta pelo meio de pagamento original. O prazo de
                  exibição no cartão ou na conta depende da instituição responsável.
                </li>
                <li>
                  Enviaremos a confirmação da solicitação e, quando disponível,
                  o comprovante do estorno.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2
                id="secao-5"
                className="font-display text-xl font-bold text-foreground"
              >
                5. Resolução Direta e Contato
              </h2>
              <p>
                Prezamos pela transparência e por um relacionamento de confiança
                com os profissionais de barbearias e salões. Caso ocorra qualquer
                cobrança indevida, falha operacional ou dúvida, entre em contato
                diretamente conosco antes de abrir qualquer contestação
                bancária:
              </p>
              <div className="rounded-lg border bg-card p-4">
                <p className="font-medium text-foreground">
                  Central de Atendimento ao Assinante:
                </p>
                <p className="mt-1">
                  E-mail:{" "}
                  <a
                    href={MAILTO_SUPORTE}
                    className="text-primary hover:underline"
                  >
                    {EMAIL_SUPORTE}
                  </a>
                </p>
                <p className="text-sm">
                  Horário de Suporte: {HORARIO_SUPORTE_COMPLETO}.
                </p>
                <p className="text-sm">
                  Prazo de Resposta: Até 24 horas úteis.
                </p>
              </div>
            </section>
          </div>

          <div className="mt-12 flex justify-center border-t pt-8">
            <Button asChild size="lg" className="font-semibold">
              <Link href="/cadastro">Criar meu perfil grátis</Link>
            </Button>
          </div>
        </article>
      </main>

      <RodapePublico />
    </div>
  );
}
