import {
  ArrowRightIcon,
  BellRingIcon,
  CheckIcon,
  LandmarkIcon,
  Link2Icon,
  ShieldCheckIcon,
  UsersRoundIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { formatarDinheiro } from "@/compartilhado/formatacao";
import {
  criarMetadadosPagina,
  DESCRICAO_HOME,
  NOME_SITE,
  TITULO_HOME,
  URL_BASE_PUBLICA,
} from "@/compartilhado/seo";
import { CenaHeroViva } from "@/componentes/landing/cena-hero-viva";
import { DemonstracaoJornada } from "@/componentes/landing/demonstracao-jornada";
import { FaqHome } from "@/componentes/landing/faq-home";
import { ImagemCenaOficios } from "@/componentes/landing/imagem-cena-oficios";
import { MolduraProduto } from "@/componentes/landing/moldura-produto";
import { MovimentoHome } from "@/componentes/landing/movimento-home";
import { PreviaPainelAmpliada } from "@/componentes/landing/previa-painel-ampliada";
import { PreviaPainelMobile } from "@/componentes/landing/previa-painel-mobile";
import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
import { obterEstadoCabecalhoPublico } from "@/componentes/publico/estado-cabecalho-publico";
import { RodapePublico } from "@/componentes/publico/rodape-publico";
import { Button } from "@/componentes/ui/button";
import { PLANO_ANUAL, PLANO_MENSAL } from "@/modulos/assinaturas/plano";

export const metadata: Metadata = criarMetadadosPagina({
  caminho: "/",
  titulo: TITULO_HOME,
  descricao: DESCRICAO_HOME,
  tituloAbsoluto: true,
});

const dadosEstruturados = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${URL_BASE_PUBLICA}/#website`,
      name: NOME_SITE,
      alternateName: ["agendaJá Hubb7", "AgendaJá", "agendaja.hubb7.com"],
      url: `${URL_BASE_PUBLICA}/`,
      inLanguage: "pt-BR",
    },
    {
      "@type": "WebApplication",
      "@id": `${URL_BASE_PUBLICA}/#app`,
      name: NOME_SITE,
      url: `${URL_BASE_PUBLICA}/`,
      description: DESCRICAO_HOME,
      applicationCategory: "BusinessApplication",
      operatingSystem: "All",
      inLanguage: "pt-BR",
      isPartOf: { "@id": `${URL_BASE_PUBLICA}/#website` },
    },
  ],
};

const etapas = [
  {
    titulo: "Mostre o que você atende",
    descricao:
      "Cadastre cada serviço com preço, duração, local e forma de cobrança. O cliente já sabe o que está escolhendo.",
  },
  {
    titulo: "O cliente escolhe um horário",
    descricao:
      "Compartilhe seu perfil. A pessoa escolhe entre os horários livres da sua agenda e envia um pedido.",
  },
  {
    titulo: "Você confere e confirma",
    descricao:
      "Confira o pagamento no seu banco quando houver valor antecipado e decida se confirma a reserva. O pedido não vira confirmação sozinho.",
  },
] as const;

const diferenciais = [
  {
    titulo: "Link pronto para Instagram e WhatsApp",
    descricao:
      "Divulgue na bio ou envie no atendimento. Seu cliente escolhe serviço, profissional e horário direto no navegador, sem baixar app nem criar senha.",
    Icone: Link2Icon,
  },
  {
    titulo: "Equipe incluída no mesmo plano",
    descricao:
      "Cadastre quantos profissionais precisar em Painel → Equipe, sem cobrança por cadeira. Cada membro pode ter serviços próprios, grade e bloqueios separados.",
    Icone: UsersRoundIcon,
  },
  {
    titulo: "Pix direto na sua conta, 0% de comissão",
    descricao:
      "Defina sinal Pix, valor integral ou pagamento presencial por serviço. O valor vai direto para o seu banco e o horário só confirma após a sua conferência.",
    Icone: LandmarkIcon,
  },
  {
    titulo: "Lembretes e resumo da semana",
    descricao:
      "Lembretes automáticos por e-mail ajudam a reduzir faltas, com histórico de clientes, resumo financeiro e integração opcional com WhatsApp no painel.",
    Icone: BellRingIcon,
  },
] as const;

const recursosInclusos = [
  "Perfil público e link para Instagram e WhatsApp",
  "Equipe com múltiplos profissionais e grades próprias",
  "Catálogo de serviços, preços e regras de cobrança",
  "Agenda com bloqueios e aprovação de reservas",
  "Registro de Pix, sinal e pagamento presencial",
  "Lembretes por e-mail, histórico de clientes e resumo financeiro",
] as const;

const tituloPreviaPainel =
  "Prévia ilustrativa do painel, com pedido pendente e próximos atendimentos";

export default async function PaginaInicial() {
  const mensal = PLANO_MENSAL;
  const estadoCabecalho = await obterEstadoCabecalhoPublico();

  return (
    <MovimentoHome className="min-h-dvh bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c"),
        }}
      />
      <CabecalhoPublico {...estadoCabecalho} />
      <main id="conteudo-principal">
        <section className="relative overflow-hidden border-b bg-card">
          <div
            aria-hidden="true"
            className="home-hero-aurora pointer-events-none absolute inset-0"
          />
          <div className="relative mx-auto grid max-w-7xl lg:min-h-[34rem] lg:grid-cols-12">
            <div className="home-introducao flex flex-col justify-center px-4 py-8 sm:px-6 sm:py-14 lg:col-span-6 lg:px-8 lg:py-16">
              <h1 className="max-w-xl text-balance font-display text-[clamp(2.35rem,4.6vw,3.65rem)] font-semibold leading-[1.05] tracking-[-0.035em]">
                Agenda online para barbearias e salões.
                <span className="home-subtitulo-hero mt-2 block text-foreground/70 dark:text-primary">
                  Você no controle de cada horário.
                </span>
              </h1>
              <p className="mt-4 max-w-lg text-pretty text-base leading-relaxed text-muted-foreground sm:mt-6 sm:text-lg">
                Mostre seus serviços, duração e regras de Pix em um link pronto
                para o Instagram e WhatsApp. O cliente escolhe o horário sem
                baixar app; você confere e confirma.
              </p>
              <div className="mt-6 flex flex-col items-start gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <Button
                  asChild
                  size="lg"
                  className="home-cta-principal h-12 w-full px-6 text-base sm:w-auto"
                >
                  <Link href="/cadastro">
                    Criar meu perfil grátis
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
                <Link
                  href="#jornada"
                  className="home-link inline-flex min-h-11 items-center gap-2 whitespace-nowrap px-1 text-sm font-semibold underline-offset-4 hover:underline"
                >
                  Ver como funciona
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </div>
              <p className="mt-3 text-xs font-medium text-muted-foreground">
                14 dias grátis · Sem cartão para começar · 0% de comissão por
                atendimento
              </p>
            </div>
            <figure className="home-produto-inicial flex min-w-0 flex-col justify-center border-t p-4 sm:p-6 lg:col-span-6 lg:border-l lg:border-t-0 lg:py-8 lg:pl-6 lg:pr-8">
              <div className="overflow-hidden rounded-xl border bg-muted">
                <CenaHeroViva>
                  <ImagemCenaOficios />
                </CenaHeroViva>
              </div>
              <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  Uma agenda por profissional, do corte ao cuidado com os
                  cabelos.
                </span>
              </figcaption>
            </figure>
          </div>
          <div className="relative border-t bg-background">
            <ul className="home-sequencia mx-auto flex max-w-7xl flex-col gap-y-3 px-4 py-5 text-sm sm:px-6 md:flex-row md:flex-wrap md:justify-center md:gap-x-8 lg:px-8">
              {[
                "Pix direto na sua conta, sem comissão por atendimento",
                "Cliente agenda pelo link, sem baixar aplicativo",
                "Você confere cada pedido antes de confirmar",
              ].map((texto) => (
                <li
                  key={texto}
                  data-home-reveal="linha"
                  className="home-item-confianca flex items-start gap-2 leading-snug"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
                  >
                    <CheckIcon className="size-3" />
                  </span>
                  {texto}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="jornada"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
        >
          <DemonstracaoJornada etapas={etapas} />
        </section>

        <section className="border-y bg-secondary/60 text-foreground">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div data-home-reveal className="lg:col-span-4">
              <h2 className="text-balance font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Primeiro, o que precisa da sua decisão. Depois, quem você vai
                atender.
              </h2>
              <p className="mt-5 max-w-md leading-relaxed text-muted-foreground">
                Pedidos pendentes aparecem antes dos próximos atendimentos.
                Hora, serviço e situação ficam juntos para você decidir com
                segurança.
              </p>
              <Button asChild variant="outline" size="lg" className="mt-6">
                <Link href="/cadastro">
                  Criar meu perfil grátis
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <figure
              data-home-reveal="visual"
              className="min-w-0 max-sm:-mx-4 lg:col-span-8"
            >
              <PreviaPainelMobile />
              <div className="hidden sm:block">
                <MolduraProduto
                  alt={tituloPreviaPainel}
                  imagemClara="/prints/dashboard-claro-v3.webp"
                  imagemEscura="/prints/dashboard-escuro-v3.webp"
                  sizes="(max-width: 1023px) 100vw, 66vw"
                />
              </div>
              <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs leading-relaxed text-muted-foreground max-sm:px-4">
                <span>
                  Prévia ilustrativa com dados fictícios. O painel real mostra
                  as reservas do seu perfil.
                </span>
                <PreviaPainelAmpliada
                  imagemClara="/prints/dashboard-claro-v3.webp"
                  imagemEscura="/prints/dashboard-escuro-v3.webp"
                  alt={tituloPreviaPainel}
                />
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="border-b bg-muted/25">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div data-home-reveal className="max-w-2xl">
              <h2 className="text-balance font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Feito para a rotina real de barbearias e salões.
              </h2>
              <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
                Menos idas e vindas no WhatsApp para responder horários livres e
                mais clareza do pedido ao atendimento.
              </p>
            </div>

            <div className="home-sequencia mt-10 grid divide-y overflow-hidden rounded-xl border bg-card md:grid-cols-2 md:divide-y-0">
              {diferenciais.map(({ titulo, descricao, Icone }, indice) => {
                const bordasDesktop =
                  indice === 0
                    ? "md:border-r md:border-b"
                    : indice === 1
                      ? "md:border-b"
                      : indice === 2
                        ? "md:border-r"
                        : "";
                return (
                  <div
                    key={titulo}
                    data-home-reveal="linha"
                    className={`p-6 sm:p-8 ${bordasDesktop}`}
                  >
                    <div className="flex items-start gap-4">
                      <span
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-primary/10 text-primary"
                      >
                        <Icone className="size-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-semibold tracking-tight">
                          {titulo}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          {descricao}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="precos"
          className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start lg:gap-12 lg:px-8"
        >
          <div data-home-reveal>
            <h2 className="text-balance font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Seu trabalho tem valor.
              <br />
              Sua agenda tem preço fixo.
            </h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">
              Experimente todos os recursos por 14 dias, contados a partir do
              primeiro salvamento do seu perfil. Sem cartão para começar, sem
              comissão por atendimento e com equipe incluída no mesmo valor.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {[
                "14 dias grátis",
                "Sem cartão",
                "0% de comissão",
                "Equipe incluída",
              ].map((selo) => (
                <span
                  key={selo}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-foreground"
                >
                  <CheckIcon
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  {selo}
                </span>
              ))}
            </div>
            <div className="mt-7 flex gap-3 border-t pt-6">
              <ShieldCheckIcon
                className="mt-0.5 size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                O teste gratuito vem antes da assinatura. A política de
                reembolso prevê 7 dias após a contratação inicial.{" "}
                <Link
                  href="/reembolso"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Entenda os prazos
                </Link>
                .
              </p>
            </div>
          </div>
          <div data-home-reveal="visual" className="min-w-0">
            <div className="grid gap-4 sm:grid-cols-2">
              <article
                aria-labelledby="plano-anual"
                data-home-palco
                className="home-plano home-plano-destaque relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-primary/40 bg-primary/5 p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3
                    id="plano-anual"
                    className="font-display text-xl font-semibold text-primary"
                  >
                    Plano anual
                  </h3>
                  <p className="home-selo-economia rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                    Economize{" "}
                    {formatarDinheiro(PLANO_ANUAL.economiaAnualCentavos)}
                  </p>
                </div>
                <p className="mt-6 flex items-baseline gap-1.5">
                  <strong className="font-display text-4xl font-semibold leading-none tracking-tight tabular-nums xl:text-[2.6rem]">
                    {formatarDinheiro(
                      PLANO_ANUAL.precoMensalEquivalenteCentavos,
                    )}
                  </strong>
                  <span className="whitespace-nowrap text-sm text-muted-foreground">
                    /mês
                  </span>
                </p>
                <p className="mt-4 text-sm font-semibold">
                  {formatarDinheiro(PLANO_ANUAL.precoCentavos)} cobrados uma vez
                  por ano{" "}
                  <span className="font-normal text-muted-foreground">
                    (em média no plano anual).
                  </span>
                </p>
                <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">
                  12 meses de acesso completo. Renovação anual até você
                  cancelar. Economia comparada a 12 mensalidades.
                </p>
                <Button
                  asChild
                  size="lg"
                  className="home-cta-principal mt-auto h-12 w-full"
                >
                  <Link href="/cadastro">
                    Criar meu perfil grátis
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
              </article>
              <article
                aria-labelledby="plano-mensal"
                data-home-palco
                className="home-plano relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card p-6"
              >
                <h3
                  id="plano-mensal"
                  className="font-display text-xl font-semibold"
                >
                  Plano mensal
                </h3>
                <p className="mt-6 flex items-baseline gap-1.5">
                  <strong className="font-display text-4xl font-semibold leading-none tracking-tight tabular-nums xl:text-[2.6rem]">
                    {formatarDinheiro(mensal.precoCentavos)}
                  </strong>
                  <span className="whitespace-nowrap text-sm text-muted-foreground">
                    /mês
                  </span>
                </p>
                <p className="mt-4 text-sm font-semibold">Cobrado todo mês.</p>
                <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">
                  Acesso completo a todos os recursos, com renovação mensal.
                  Cancele quando quiser pelo painel.
                </p>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="mt-auto h-12 w-full"
                >
                  <Link href="/cadastro">
                    Criar meu perfil grátis
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
              </article>
            </div>
            <h3 className="mt-7 font-display text-base font-semibold">
              Todos os recursos nos dois planos
            </h3>
            <ul className="home-sequencia grid gap-3 border-b py-5 text-sm sm:grid-cols-2 sm:gap-x-6">
              {recursosInclusos.map((texto) => (
                <li
                  key={texto}
                  data-home-reveal="linha"
                  className="flex items-start gap-2.5"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
                  >
                    <CheckIcon className="size-3.5" />
                  </span>
                  <span className="leading-snug">{texto}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed text-muted-foreground">
              <span>14 dias de teste grátis. Sem cartão para começar.</span>
              <span>
                Assinatura processada pelo Mercado Pago.{" "}
                <Link
                  href="/termos"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Termos de uso
                </Link>
              </span>
            </div>
          </div>
        </section>

        <FaqHome />

        <section className="border-t bg-card">
          <div
            data-home-reveal
            className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 sm:py-16 lg:flex-row lg:items-center lg:px-8"
          >
            <div className="max-w-2xl">
              <h2 className="text-balance font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Pronto para organizar sua agenda sem pagar comissão?
              </h2>
              <p className="mt-2.5 text-base text-muted-foreground">
                Teste grátis por 14 dias sem cadastrar cartão. Comece em minutos
                e cancele quando quiser.
              </p>
            </div>
            <Button
              asChild
              size="lg"
              className="home-cta-principal h-12 w-full shrink-0 px-6 text-base sm:w-auto"
            >
              <Link href="/cadastro">
                Criar meu perfil grátis
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      </main>
      <RodapePublico />
    </MovimentoHome>
  );
}
