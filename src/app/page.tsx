import {
  ArrowRightIcon,
  CheckIcon,
  ClockIcon,
  LandmarkIcon,
  MapPinIcon,
  ShieldCheckIcon,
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
import { ImagemCenaOficios } from "@/componentes/landing/imagem-cena-oficios";
import { MolduraProduto } from "@/componentes/landing/moldura-produto";
import { MovimentoHome } from "@/componentes/landing/movimento-home";
import { PreviaPainelMobile } from "@/componentes/landing/previa-painel-mobile";
import { CabecalhoPublico } from "@/componentes/publico/cabecalho-publico";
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
];

export default function PaginaInicial() {
  const mensal = PLANO_MENSAL;
  return (
    <MovimentoHome className="min-h-dvh bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c"),
        }}
      />
      <CabecalhoPublico />
      <main id="conteudo-principal">
        <section className="relative overflow-hidden border-b bg-card">
          <div
            aria-hidden="true"
            className="home-hero-aurora pointer-events-none absolute inset-0"
          />
          <div className="relative mx-auto grid max-w-7xl lg:min-h-[34rem] lg:grid-cols-12">
            <div className="home-introducao flex flex-col justify-center px-4 py-8 sm:px-6 sm:py-14 lg:col-span-6 lg:px-8 lg:py-16">
              <p className="home-selo-editorial mb-4 inline-flex items-center gap-2.5 self-start border-l-2 border-primary pl-3 text-sm font-semibold text-primary sm:mb-6">
                <span
                  aria-hidden="true"
                  className="home-ponto-vivo size-2 rounded-full bg-primary"
                />
                agendaJá Hubb7 para barbearias e salões
              </p>
              <h1 className="max-w-xl text-balance font-display text-[clamp(2.4rem,5vw,4.2rem)] font-semibold leading-[1.06] tracking-[-0.035em] lg:text-[clamp(2.4rem,3.2vw,2.9rem)]">
                Seu serviço em destaque.
                <span className="home-subtitulo-hero mt-1.5 block text-muted-foreground sm:mt-2">
                  Sua agenda nas suas mãos.
                </span>
              </h1>
              <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-muted-foreground sm:mt-6 sm:text-lg">
                No agendaJá, mostre seus serviços e horários. O cliente envia um
                pedido; você confere e decide quando confirmar.
              </p>
              <div className="mt-6 flex flex-col items-start gap-2 sm:mt-8 sm:gap-3 xl:flex-row xl:items-center">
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
            </div>
            <figure className="home-produto-inicial flex min-w-0 flex-col border-t lg:col-span-6 lg:border-l lg:border-t-0">
              <CenaHeroViva>
                <ImagemCenaOficios />
              </CenaHeroViva>
              <figcaption className="flex min-h-[3.25rem] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 text-xs sm:px-6">
                <span className="font-semibold">
                  Uma agenda por profissional, do corte ao cuidado com os
                  cabelos.
                </span>
                <span className="text-muted-foreground">
                  Imagem editorial ilustrativa
                </span>
              </figcaption>
            </figure>
          </div>
          <div className="relative border-t bg-background">
            <ul className="home-sequencia mx-auto flex max-w-7xl flex-col gap-y-3 px-4 py-5 text-sm sm:px-6 md:flex-row md:flex-wrap md:justify-center md:gap-x-6 lg:px-8">
              {[
                "Se houver pagamento antecipado, o Pix vai direto à sua conta",
                "Horários livres atualizados na agenda",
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
                Primeiro, o que precisa de você. Depois, quem vem atender.
              </h2>
              <p className="mt-5 max-w-md leading-relaxed text-muted-foreground">
                Pedidos pendentes aparecem antes dos próximos atendimentos.
                Hora, serviço e situação ficam juntos para você decidir com
                segurança.
              </p>
              <Link
                href="/profissionais"
                className="home-link mt-6 inline-flex min-h-11 items-center gap-2 border-b border-current text-sm font-semibold hover:opacity-75"
              >
                Encontrar barbearias e salões
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <figure
              data-home-reveal="visual"
              className="min-w-0 max-sm:-mx-4 lg:col-span-8"
            >
              <PreviaPainelMobile />
              <div className="hidden sm:block">
                <MolduraProduto
                  alt="Prévia ilustrativa do painel, com pedido pendente e próximos atendimentos"
                  imagemClara="/prints/dashboard-claro-v3.webp"
                  imagemEscura="/prints/dashboard-escuro-v3.webp"
                  sizes="(max-width: 1023px) 100vw, 66vw"
                />
              </div>
              <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-xs leading-relaxed text-muted-foreground max-sm:px-4">
                <span>
                  Prévia ilustrativa com dados fictícios. O painel real mostra
                  as reservas do seu perfil.
                </span>
                <a
                  href="/prints/dashboard-claro-v3.webp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden min-h-11 items-center font-semibold text-foreground underline underline-offset-4 sm:inline-flex dark:hidden"
                >
                  Ampliar prévia{" "}
                  <span className="sr-only">(abre em nova aba)</span>
                </a>
                <a
                  href="/prints/dashboard-escuro-v3.webp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden min-h-11 items-center font-semibold text-foreground underline underline-offset-4 dark:sm:inline-flex"
                >
                  Ampliar prévia{" "}
                  <span className="sr-only">(abre em nova aba)</span>
                </a>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="bg-muted/25">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div data-home-reveal className="max-w-2xl">
              <h2 className="text-balance font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                O cliente entende o serviço antes de escolher.
              </h2>
              <p className="mt-4 max-w-lg leading-relaxed text-muted-foreground">
                Em cada serviço, você informa preço, duração, local e cobrança.
                Essas informações acompanham a escolha do horário no perfil
                público.
              </p>
            </div>
            <div className="home-sequencia mt-10 grid border-y md:grid-cols-2">
              <div
                data-home-reveal="linha"
                className="home-vitrine-oficio py-6 md:pr-10"
              >
                <h3 className="font-display text-2xl font-semibold tracking-tight">
                  Corte e barba
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Mostre cada atendimento separadamente, com seu tempo, valor e
                  regra de cobrança.
                </p>
                <div
                  aria-hidden="true"
                  className="mt-4 flex flex-wrap gap-2 text-xs"
                >
                  <span className="home-pilula-oficio inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 font-medium text-foreground">
                    <ClockIcon className="size-3 text-primary" />
                    50 min · R$ 60,00
                  </span>
                  <span className="home-pilula-oficio inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 font-medium text-foreground">
                    <LandmarkIcon className="size-3 text-primary" />
                    Sinal Pix 50%
                  </span>
                </div>
              </div>
              <div
                data-home-reveal="linha"
                className="home-vitrine-oficio border-t py-6 md:border-l md:border-t-0 md:pl-10"
              >
                <h3 className="font-display text-2xl font-semibold tracking-tight">
                  Cabelo e beleza
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Escova, manicure e outros serviços seguem o mesmo caminho de
                  escolha e confirmação.
                </p>
                <div
                  aria-hidden="true"
                  className="mt-4 flex flex-wrap gap-2 text-xs"
                >
                  <span className="home-pilula-oficio inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 font-medium text-foreground">
                    <ClockIcon className="size-3 text-primary" />
                    1h 15min · R$ 90,00
                  </span>
                  <span className="home-pilula-oficio inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 font-medium text-foreground">
                    <MapPinIcon className="size-3 text-primary" />
                    Presencial no salão
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="border-t bg-background/60">
            <div
              data-home-reveal="linha"
              className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(12rem,0.7fr)_1.3fr] lg:items-center lg:px-8"
            >
              <div>
                <p className="text-sm font-semibold text-primary">
                  Quando existe pagamento antecipado
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  O valor vai direto para a conta do profissional.
                </p>
              </div>
              <ol className="home-fluxo-pix home-sequencia grid gap-3 text-sm sm:grid-cols-3 sm:gap-4">
                {[
                  "O cliente envia um pedido",
                  "Você confere o Pix no seu banco",
                  "Você decide se confirma",
                ].map((etapa, indice) => (
                  <li
                    key={etapa}
                    data-home-reveal="linha"
                    className="home-passo-pix relative flex items-start gap-2.5 rounded-lg border bg-card/75 px-3.5 py-2.5"
                  >
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-primary/10 font-display text-xs font-semibold tabular-nums text-primary">
                      0{indice + 1}
                    </span>
                    <span className="leading-snug">{etapa}</span>
                  </li>
                ))}
              </ol>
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
              primeiro salvamento do seu perfil. Para continuar depois do teste,
              escolha entre a cobrança anual e a mensal. Não cobramos comissão
              por atendimento.
            </p>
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3
                    id="plano-anual"
                    className="font-display text-xl font-semibold text-primary"
                  >
                    Plano anual
                  </h3>
                  <p className="home-selo-economia rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                    Economize {formatarDinheiro(PLANO_ANUAL.economiaAnualCentavos)}
                  </p>
                </div>
                <p className="mt-6 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <strong className="font-display text-[2.75rem] font-semibold leading-none tracking-tight tabular-nums sm:text-5xl">
                    {formatarDinheiro(
                      PLANO_ANUAL.precoMensalEquivalenteCentavos,
                    )}
                  </strong>
                  <span className="text-sm text-muted-foreground">
                    /mês, em média
                  </span>
                </p>
                <p className="mt-4 text-sm font-semibold">
                  {formatarDinheiro(PLANO_ANUAL.precoCentavos)} cobrados uma vez
                  por ano.
                </p>
                <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">
                  12 meses de acesso. A cobrança se repete a cada ano até você
                  cancelar. A economia é comparada a 12 mensalidades.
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
                <p className="mt-6 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <strong className="font-display text-4xl font-semibold leading-none tracking-tight tabular-nums sm:text-[2.5rem]">
                    {formatarDinheiro(mensal.precoCentavos)}
                  </strong>
                  <span className="text-sm text-muted-foreground">/mês</span>
                </p>
                <p className="mt-4 text-sm font-semibold">Cobrado todo mês.</p>
                <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">
                  Acesso a todos os recursos, com renovação mensal. Cancele a
                  renovação quando quiser.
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
            <h3 className="mt-6 font-display text-base font-semibold">
              Todos os recursos nos dois planos
            </h3>
            <ul className="home-sequencia grid gap-3 border-b py-6 text-sm">
              {[
                "Perfil público e link para agendamento",
                "Catálogo de serviços, preços e regras de cobrança",
                "Agenda com bloqueios e aprovação de reservas",
                "Registro de Pix, sinal e pagamento presencial",
                "Lembretes por e-mail e resumo financeiro",
              ].map((texto) => (
                <li
                  key={texto}
                  data-home-reveal="linha"
                  className="flex items-center gap-3"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
                  >
                    <CheckIcon className="size-3.5" />
                  </span>
                  {texto}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-center text-sm text-muted-foreground">
              14 dias de teste. Sem cartão para começar.
            </p>
            <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
              Assinatura anual ou mensal processada pelo Mercado Pago.{" "}
              <Link href="/termos" className="underline underline-offset-4">
                Termos de uso
              </Link>
            </p>
          </div>
        </section>
      </main>
      <RodapePublico />
    </MovimentoHome>
  );
}
