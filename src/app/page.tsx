import {
  ArrowRightIcon,
  BellRingIcon,
  CalendarCheck2Icon,
  CreditCardIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
  ZapIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { CabecalhoPublico } from "@/componentes/cabecalho-publico";
import { Marca } from "@/componentes/marca";
import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";

export const metadata: Metadata = {
  title: "agendaJá — Agendamentos e cobranças para autônomos",
  description:
    "Página de agendamentos, organização da agenda e registro de cobranças externas para profissionais autônomos.",
};

const recursos = [
  {
    icone: CreditCardIcon,
    titulo: "Cobrança externa por Pix",
    descricao:
      "Compartilhe suas instruções de pagamento. O cliente avisa que pagou e você confere antes de confirmar.",
  },
  {
    icone: MessageSquareIcon,
    titulo: "Contato direto no WhatsApp",
    descricao:
      "Abra a conversa com os dados da reserva para combinar detalhes diretamente com o cliente.",
  },
  {
    icone: CalendarCheck2Icon,
    titulo: "Gestão Inteligente de Horários",
    descricao:
      "Defina seus horários de atendimento, bloqueie intervalos e mantenha sua rotina sempre organizada.",
  },
  {
    icone: BellRingIcon,
    titulo: "Lembretes de atendimento",
    descricao:
      "Organize lembretes por e-mail e use o atalho do WhatsApp quando precisar falar com o cliente.",
  },
  {
    icone: ShieldCheckIcon,
    titulo: "Proteção Automática Anti Double-Booking",
    descricao:
      "Segurança automática que impede que dois clientes marquem o mesmo horário simultaneamente.",
  },
  {
    icone: ZapIcon,
    titulo: "Link Próprio na Bio",
    descricao:
      "Uma página linda e rápida para colocar no seu Instagram e receber clientes sem atrito.",
  },
] as const;

const etapas = [
  {
    passo: "01",
    titulo: "Crie seu perfil e cadastre seus serviços",
    texto: "Defina seus preços, duração dos procedimentos e o valor do sinal via Pix.",
  },
  {
    passo: "02",
    titulo: "Defina seus horários de atendimento",
    texto: "Configure seus dias de trabalho, horários de intervalo e períodos de folga.",
  },
  {
    passo: "03",
    titulo: "Divulgue seu link no Instagram e WhatsApp",
    texto: "Seu cliente escolhe um horário e, quando houver sinal, informa o pagamento para você conferir.",
  },
] as const;

export default function PaginaInicial() {
  return (
    <div className="min-h-[100dvh] bg-background text-foreground selection:bg-primary/20 selection:text-primary">
      <CabecalhoPublico />

      <main id="conteudo-principal">
        {/* HERO SECTION MINIMALISTA & ELEGANTE */}
        <section className="relative overflow-hidden border-b py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
            {/* LADO ESQUERDO: COPY, CTAs E INDICADORES */}
            <div className="flex flex-col items-start lg:col-span-6">
              {/* Título Principal Minimalista */}
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
                Menos tempo organizando a agenda.{" "}
                <span className="text-primary">Mais clareza para você e seus clientes.</span>
              </h1>

              {/* Subtítulo */}
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Tenha sua página própria de agendamentos, controle horários e acompanhe cobranças feitas diretamente entre você e seus clientes.
              </p>

              {/* Botões de Ação */}
              <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Button asChild size="lg" className="h-12 gap-2 px-6 text-base font-semibold shadow-sm">
                  <Link href="/cadastro">
                    Criar meu perfil grátis
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
                  <Link href="/profissionais">Explorar profissionais</Link>
                </Button>
              </div>

              {/* 3 Recursos Chave Minimalistas Abaixo dos Botões */}
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ZapIcon className="size-3.5 text-primary" aria-hidden="true" />
                  Cobrança Pix combinada
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarCheck2Icon className="size-3.5 text-primary" aria-hidden="true" />
                  Horários em tempo real
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MessageSquareIcon className="size-3.5 text-primary" aria-hidden="true" />
                  Contato direto no WhatsApp
                </span>
              </div>
            </div>

            {/* LADO DIREITO: IMAGEM LIMPA E SEM ELEMENTOS POR CIMA */}
            <div className="relative lg:col-span-6">
              <div className="relative mx-auto max-w-lg overflow-hidden rounded-2xl border bg-card p-1.5 shadow-xl ring-1 ring-border/50 transition-shadow hover:shadow-2xl">
                <div className="relative overflow-hidden rounded-xl bg-muted aspect-[16/10]">
                  {/* Imagem do Modo Claro */}
                  <Image
                    src="/hero-showcase-light.jpg"
                    alt="Demonstração do aplicativo no smartphone - Modo Claro"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover dark:hidden"
                  />
                  {/* Imagem do Modo Escuro */}
                  <Image
                    src="/hero-showcase-dark.jpg"
                    alt="Demonstração do aplicativo no smartphone - Modo Escuro"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="hidden object-cover dark:block"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SEÇÃO DE RECURSOS E BENEFÍCIOS */}
        <section className="border-b py-16 sm:py-20 lg:py-24 bg-card/40">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="outline" className="mb-3 text-xs font-semibold uppercase tracking-wider text-primary">
                Feito para o seu dia a dia
              </Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Tudo o que você precisa para lotar a agenda sem estresse
              </h2>
              <p className="mt-4 text-base text-muted-foreground">
                Projetado especificamente para tatuadores, barbeiros, manicures, maquiadores e autônomos que querem focar no atendimento.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {recursos.map((recurso) => (
                <div
                  key={recurso.titulo}
                  className="group relative flex flex-col rounded-2xl border bg-card p-6 shadow-xs transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
                >
                  <div className="mb-4 grid size-12 place-items-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <recurso.icone className="size-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-foreground">
                    {recurso.titulo}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {recurso.descricao}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* COMO FUNCIONA */}
        <section className="border-b py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Comece com 3 passos simples
              </h2>
              <p className="mt-3 text-base text-muted-foreground">
                Sem complicação, sem termos técnicos difíceis. Direto ao ponto.
              </p>
            </div>

            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {etapas.map((etapa) => (
                <div
                  key={etapa.passo}
                  className="relative flex flex-col rounded-2xl border bg-card p-6 shadow-xs"
                >
                  <span className="mb-3 font-display text-3xl font-extrabold text-primary/70">
                    {etapa.passo}
                  </span>
                  <h3 className="font-display text-base font-bold text-foreground">
                    {etapa.titulo}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {etapa.texto}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BANNER FINAL DE CONVERSÃO */}
        <section className="relative overflow-hidden py-16 sm:py-20 bg-primary/5">
          <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl">
              <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                Pronto para transformar o agendamento dos seus clientes?
              </h2>
              <p className="mt-4 text-base text-muted-foreground sm:text-lg">
                Crie sua conta, aproveite os 14 dias de teste grátis e comece a organizar seus agendamentos hoje.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" className="h-12 px-8 text-base font-semibold shadow-lg">
                  <Link href="/cadastro">
                    Começar teste grátis agora
                    <ArrowRightIcon className="ml-1 size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 px-8 text-base">
                  <Link href="/profissionais">Ver estúdios e profissionais</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t bg-card py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <Marca />
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} <span translate="no">agendaJá</span> — Plataforma de agendamentos e cobranças para autônomos.
          </p>
        </div>
      </footer>
    </div>
  );
}
