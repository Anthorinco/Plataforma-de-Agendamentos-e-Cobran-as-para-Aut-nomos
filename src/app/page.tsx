import {
  ArrowRightIcon,
  CalendarCheck2Icon,
  CircleCheckBigIcon,
  CircleDollarSignIcon,
  Link2Icon,
  ShieldCheckIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { formatarDinheiro } from "@/compartilhado/formatacao";
import { CabecalhoPublico } from "@/componentes/cabecalho-publico";
import { MovimentoHome } from "@/componentes/landing/movimento-home";
import { MolduraProduto } from "@/componentes/landing/moldura-produto";
import { RodapePublico } from "@/componentes/rodape-publico";
import { Button } from "@/componentes/ui/button";
import { PLANO_MENSAL } from "@/modulos/assinaturas/plano";

export const metadata: Metadata = {
  title: "agendaJá - Agendamentos e cobranças para autônomos",
  description:
    "Organize reservas, horários e cobranças externas em uma agenda feita para profissionais autônomos.",
};

const etapas = [
  {
    titulo: "Cadastre seus serviços",
    descricao:
      "Informe preços, duração e a forma de cobrança usada em cada atendimento.",
    Icone: CircleDollarSignIcon,
  },
  {
    titulo: "Defina quando atende",
    descricao:
      "Escolha seus dias, horários e bloqueios para manter a agenda sempre atualizada.",
    Icone: CalendarCheck2Icon,
  },
  {
    titulo: "Compartilhe seu link",
    descricao:
      "O cliente escolhe um horário e você acompanha a reserva no mesmo painel.",
    Icone: Link2Icon,
  },
] as const;

const compromissos = [
  "O Pix acontece diretamente entre você e o cliente.",
  "O sistema impede reservas conflitantes no mesmo horário.",
  "Você decide quando o pagamento foi conferido.",
] as const;

export default function PaginaInicial() {
  return (
    <MovimentoHome className="min-h-[100dvh] bg-background text-foreground selection:bg-primary/20 selection:text-primary">
      <CabecalhoPublico />

      <main id="conteudo-principal">
        <section className="relative overflow-hidden border-b">
          <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl 2xl:max-w-[1536px] items-center gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-16">
            <div className="home-introducao flex flex-col items-start lg:col-span-6">
              <h1 className="max-w-2xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem]">
                Não perca seu dia organizando horários.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Reúna agenda, reservas e cobranças em um só lugar, com um link simples para seus clientes.
              </p>
              <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="h-12 px-6 text-base font-semibold shadow-sm active:translate-y-px"
                >
                  <Link href="/cadastro">
                    Criar meu perfil grátis
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 px-6 text-base active:translate-y-px"
                >
                  <Link href="#jornada">Ver como funciona</Link>
                </Button>
              </div>
            </div>

            <MolduraProduto
              alt="Visão geral do painel da agendaJá"
              imagemClara="/prints/dashboard-claro.png"
              imagemEscura="/prints/dashboard-escuro.png"
              sizes="(max-width: 1023px) 100vw, 50vw"
              principal
              inclinada
              className="home-produto-inicial mx-auto w-full max-w-2xl lg:col-span-6"
            />
          </div>
        </section>

        <section id="jornada" className="border-b py-16 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-4 sm:px-6 lg:px-8">
            <div data-revelar className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                A rotina inteira fica mais clara.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                Acompanhe o trabalho na mesma ordem em que você vive o dia.
              </p>
            </div>

            <div data-revelar className="mt-14 grid items-center gap-10 lg:mt-20 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <h3 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  Veja o dia antes de começar.
                </h3>
                <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Reservas, horários livres e bloqueios aparecem juntos, sem procurar conversa por conversa.
                </p>
              </div>
              <MolduraProduto
                alt="Agenda semanal da agendaJá com reservas e horários organizados"
                imagemClara="/prints/agenda-claro.png"
                imagemEscura="/prints/agenda-escuro.png"
                sizes="(max-width: 1023px) 100vw, 58vw"
                className="w-full lg:col-span-7"
              />
            </div>

            <div data-revelar className="mt-20 grid items-center gap-10 lg:mt-28 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5 lg:col-start-8">
                <h3 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  Do Pix à confirmação, sem perder o controle.
                </h3>
                <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                  O cliente informa o pagamento. Você confere o recebimento e confirma a reserva no mesmo fluxo.
                </p>
              </div>
              <MolduraProduto
                alt="Reserva aguardando conferência do pagamento Pix na agendaJá"
                imagemClara="/prints/pagamento-claro.png"
                imagemEscura="/prints/pagamento-escuro.png"
                sizes="(max-width: 1023px) 100vw, 58vw"
                className="w-full lg:col-span-7 lg:col-start-1 lg:row-start-1"
              />
            </div>
          </div>
        </section>

        <section className="border-b bg-muted/20 py-16 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                O produto acompanha o seu crescimento.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                Configure o que oferece e acompanhe seu plano sem sair do painel.
              </p>
            </div>

            <div className="mt-12 grid gap-12 lg:grid-cols-12 lg:gap-10">
              <article data-revelar className="lg:col-span-7">
                <MolduraProduto
                  alt="Serviços cadastrados na agendaJá com preços e formas de cobrança"
                  imagemClara="/prints/servicos-claro.png"
                  imagemEscura="/prints/servicos-escuro.png"
                  sizes="(max-width: 1023px) 100vw, 58vw"
                  className="w-full"
                />
                <div className="mt-6 max-w-xl">
                  <h3 className="font-display text-2xl font-bold tracking-tight">
                    Seus serviços ficam prontos para vender.
                  </h3>
                  <p className="mt-3 leading-relaxed text-muted-foreground">
                    Defina valor, duração, local e regra de cobrança para cada atendimento.
                  </p>
                </div>
              </article>

              <article data-revelar className="lg:col-span-5 lg:pt-16">
                <MolduraProduto
                  alt="Plano mensal da agendaJá com recursos incluídos"
                  imagemClara="/prints/plano-claro.png"
                  imagemEscura="/prints/plano-escuro.png"
                  sizes="(max-width: 1023px) 100vw, 42vw"
                  className="w-full"
                />
                <div className="mt-6 max-w-lg">
                  <h3 className="font-display text-2xl font-bold tracking-tight">
                    Um plano simples para continuar atendendo.
                  </h3>
                  <p className="mt-3 leading-relaxed text-muted-foreground">
                    <strong className="font-semibold text-foreground">
                      {formatarDinheiro(PLANO_MENSAL.precoCentavos)} por mês
                    </strong>
                    , com todos os recursos do sistema e sem taxa oculta.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="precos" className="border-b bg-card/30 py-16 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-4 sm:px-6 lg:px-8">
            <div data-revelar className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                Plano Simples e Transparente
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Tudo o que seu negócio precisa por um valor fixo.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                Sem comissões sobre seus atendimentos. Sem surpresas no fim do mês.
              </p>
            </div>

            <div data-revelar className="mx-auto mt-12 max-w-lg rounded-2xl border bg-card p-8 shadow-sm sm:p-10">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-bold text-foreground">
                    AgendaJá Pro
                  </h3>
                  <p className="text-sm text-muted-foreground">Acesso ilimitado a todas as ferramentas</p>
                </div>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                  Sem Fidelidade
                </span>
              </div>

              <div className="mt-6 flex items-baseline gap-1">
                <span className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
                  {formatarDinheiro(PLANO_MENSAL.precoCentavos)}
                </span>
                <span className="text-sm font-medium text-muted-foreground">
                  /{PLANO_MENSAL.descricaoPreco}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Cobrança recorrente mensal em Reais (BRL). Cancele quando quiser com 1 clique no painel.
              </p>

              <div className="mt-8 border-t pt-8">
                <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  O que está incluso no seu plano:
                </p>
                <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                  <li className="flex items-center gap-3">
                    <CircleCheckBigIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>Página pública exclusiva para divulgação do seu link</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CircleCheckBigIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>Agendamentos ilimitados realizados pelos seus clientes</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CircleCheckBigIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>Catálogo de serviços com valores, duração e regras</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CircleCheckBigIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>Pagamentos Pix direto na sua conta, sem taxas intermediárias</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CircleCheckBigIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>Bloqueios inteligentes de horários e folgas na agenda</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CircleCheckBigIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>Lembretes e notificações automáticas de atendimento</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 space-y-4">
                <Button asChild size="lg" className="h-12 w-full text-base font-semibold shadow-sm">
                  <Link href="/cadastro">
                    Começar com 7 dias de garantia
                    <ArrowRightIcon className="ml-1 size-4" aria-hidden="true" />
                  </Link>
                </Button>

                <div className="rounded-lg bg-muted/40 p-3 text-center text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">
                    🔒 Pagamento 100% seguro processado pela Stripe
                  </p>
                  <p className="mt-1">
                    Garantia incondicional de 7 dias (Art. 49 CDC) com reembolso integral.
                  </p>
                </div>

                <div className="flex justify-center gap-4 text-xs text-muted-foreground">
                  <Link href="/termos" className="hover:underline">
                    Termos de Uso
                  </Link>
                  <span>•</span>
                  <Link href="/reembolso" className="hover:underline">
                    Política de Cancelamento
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b bg-card/40 py-16 sm:py-20 lg:py-24">
          <div data-revelar className="mx-auto grid max-w-7xl 2xl:max-w-[1536px] gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
            <div className="lg:col-span-5">
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Comece sem complicar sua rotina.
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
                Configure uma vez e deixe o caminho de cada nova reserva claro para você e seu cliente.
              </p>
            </div>
            <ol className="grid border-t lg:col-span-7">
              {etapas.map(({ titulo, descricao, Icone }) => (
                <li
                  key={titulo}
                  className="grid gap-4 border-b py-6 sm:grid-cols-[auto_1fr] sm:items-start sm:gap-5"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary dark:bg-primary/15">
                    <Icone className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold">{titulo}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground sm:text-base">
                      {descricao}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="py-16 sm:py-20 lg:py-24">
          <div data-revelar className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <ShieldCheckIcon
              className="mx-auto size-9 text-primary"
              aria-hidden="true"
            />
            <h2 className="mx-auto mt-5 max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Você continua no controle.
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              A agendaJá organiza a reserva sem esconder de você o que está acontecendo.
            </p>
            <ul className="mt-10 grid divide-y border-y text-left md:grid-cols-3 md:divide-x md:divide-y-0">
              {compromissos.map((compromisso) => (
                <li key={compromisso} className="flex gap-3 px-5 py-5">
                  <CircleCheckBigIcon
                    className="mt-0.5 size-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="text-sm leading-relaxed">{compromisso}</span>
                </li>
              ))}
            </ul>
            <Button
              asChild
              size="lg"
              className="mt-10 h-12 px-7 text-base font-semibold shadow-sm active:translate-y-px"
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
