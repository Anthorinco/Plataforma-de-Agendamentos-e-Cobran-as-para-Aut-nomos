import { ArrowRightIcon, CheckIcon, ShieldCheckIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { formatarDinheiro } from "@/compartilhado/formatacao";
import { CabecalhoPublico } from "@/componentes/cabecalho-publico";
import { MovimentoHome } from "@/componentes/landing/movimento-home";
import { MolduraProduto } from "@/componentes/landing/moldura-produto";
import { RodapePublico } from "@/componentes/rodape-publico";
import { Button } from "@/componentes/ui/button";
import { novosPrecosConfigurados } from "@/modulos/assinaturas/configuracao-precos";
import { PLANO_ANUAL, PLANO_MENSAL, PLANO_MENSAL_LEGADO } from "@/modulos/assinaturas/plano";

export const metadata: Metadata = {
  title: "agendaJá - Agendamentos e cobranças para autônomos",
  description:
    "Seu cliente escolhe o horário, o Pix chega direto a você e a confirmação continua nas suas mãos. Experimente a agendaJá por 14 dias.",
};

const etapas = [
  {
    titulo: "Seu serviço, suas regras",
    descricao:
      "Cadastre preço, duração e local. Escolha entre pagamento presencial, sinal ou valor antecipado.",
  },
  {
    titulo: "Um link para reservar",
    descricao:
      "Defina seus horários e compartilhe o perfil. O cliente escolhe o serviço e um horário disponível.",
  },
  {
    titulo: "A decisão continua sua",
    descricao:
      "Confira o Pix na sua conta e confirme a reserva. Sem procurar o combinado em conversas espalhadas.",
  },
];

export default function PaginaInicial() {
  const ofertaNovaAtiva = novosPrecosConfigurados();
  const mensal = ofertaNovaAtiva ? PLANO_MENSAL : PLANO_MENSAL_LEGADO;
  return (
    <MovimentoHome className="min-h-dvh bg-background text-foreground">
      <CabecalhoPublico />
      <main id="conteudo-principal">
        <section className="border-b">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
            <div className="home-introducao lg:col-span-5">
              <p className="mb-5 text-sm font-semibold text-primary">
                Para quem atende com hora marcada
              </p>
              <h1 className="max-w-xl font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                Sua agenda organizada.
                <br />
                <span className="text-muted-foreground">A decisão é sua.</span>
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
                Seu cliente escolhe o horário. O Pix chega direto a você. E cada
                reserva só é confirmada depois da sua aprovação.
              </p>
              <div className="mt-8 flex flex-col items-start gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-12 w-full px-6 text-base sm:w-auto"
                >
                  <Link href="/cadastro">
                    Criar meu perfil grátis
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
                <p className="text-sm text-muted-foreground">
                  14 dias de teste ao salvar seu perfil. Sem cartão.
                </p>
                <Link
                  href="#jornada"
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline"
                >
                  Ver como funciona{" "}
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
            <figure className="home-produto-inicial min-w-0 lg:col-span-7">
              <div className="mb-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">
                  Seu espaço de trabalho
                </span>
                <span>Prévia ilustrativa</span>
              </div>
              <MolduraProduto
                alt="Ilustração do painel da agendaJá com uma reserva pendente e próximos atendimentos"
                imagemClara="/prints/dashboard-claro-v3.webp"
                imagemEscura="/prints/dashboard-escuro-v3.webp"
                sizes="(max-width: 1023px) 100vw, 58vw"
                principal
                aspecto="aspect-[16/10]"
                posicao="object-top"
                escala="max-sm:scale-[2.6] max-sm:origin-[30%_18%] sm:scale-100"
              />
              <figcaption className="mt-3 text-center text-xs text-muted-foreground sm:text-left">
                Prévia ilustrativa com dados fictícios. Em destaque, uma reserva pendente para aprovação.
              </figcaption>
            </figure>
          </div>
          <div className="border-t bg-muted/30">
            <ul className="mx-auto grid max-w-7xl gap-4 px-4 py-5 text-sm sm:px-6 md:grid-cols-3 lg:px-8">
              {[
                "Pix direto na sua conta",
                "Proteção contra horários conflitantes",
                "Confirmação feita por você",
              ].map((texto) => (
                <li key={texto} className="flex items-center gap-2">
                  <CheckIcon
                    className="size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  {texto}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="jornada"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
        >
          <div
            data-revelar
            className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:gap-16"
          >
            <div>
              <p className="text-sm font-semibold text-muted-foreground">
                Da divulgação à confirmação
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Menos mensagens.
                <br />
                Mais tempo para atender.
              </h2>
            </div>
            <ol className="divide-y border-y">
              {etapas.map((etapa, indice) => (
                <li
                  key={etapa.titulo}
                  className="grid grid-cols-[2rem_1fr] gap-4 py-6"
                >
                  <span className="pt-1 text-sm tabular-nums text-muted-foreground">
                    0{indice + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold">
                      {etapa.titulo}
                    </h3>
                    <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">
                      {etapa.descricao}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div
            data-revelar
            className="mt-14 grid items-start gap-8 lg:grid-cols-12"
          >
            <figure className="min-w-0 lg:col-span-8">
              <MolduraProduto
                alt="Agenda semanal da agendaJá com reservas e horários organizados"
                imagemClara="/prints/agenda-claro-v2.webp"
                imagemEscura="/prints/agenda-escuro-v2.webp"
                sizes="(max-width: 1023px) 100vw, 66vw"
                aspecto="aspect-[4/3] sm:aspect-[16/10]"
                posicao="object-top max-sm:object-[28%_72%]"
                escala="max-sm:scale-[3] max-sm:origin-[58%_78%] sm:scale-100"
              />
              <figcaption className="mt-3 text-sm text-muted-foreground">
                Na prévia: um atendimento confirmado na grade semanal.
              </figcaption>
            </figure>
            <div className="border-l-2 border-primary pl-6 lg:col-span-4 lg:mt-8">
              <h3 className="font-display text-2xl font-semibold tracking-tight">
                O próximo atendimento não se perde na conversa.
              </h3>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                Encontre quem vem, o serviço escolhido e o que falta confirmar.
                Folgas e bloqueios também entram na conta.
              </p>
              <p className="mt-5 text-sm text-muted-foreground">
                A agendaJá registra a cobrança. A conferência do pagamento é
                feita por você, no seu banco.
              </p>
            </div>
          </div>
        </section>

        <section className="border-y bg-muted/25">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:px-8">
            <article data-revelar className="flex flex-col justify-between rounded-xl border bg-card p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span className="font-semibold uppercase tracking-wider text-primary">
                    Antes da reserva
                  </span>
                  <span>Catálogo de serviços</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight">
                  O cliente já sabe o que está escolhendo.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Preço, duração e modelo de cobrança ficam transparentes antes da seleção do horário, evitando dúvidas no WhatsApp.
                </p>
                <ul className="mt-4 mb-6 grid gap-2 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>Duração estimada e valor fixo definidos por você</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>Regra explícita: sinal Pix ou pagamento presencial</span>
                  </li>
                </ul>
              </div>
              <figure className="mt-auto">
                <MolduraProduto
                  alt="Serviços cadastrados na agendaJá com preços e formas de cobrança"
                  imagemClara="/prints/servicos-claro-v2.webp"
                  imagemEscura="/prints/servicos-escuro-v2.webp"
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  aspecto="aspect-[16/10]"
                  posicao="object-top-left sm:object-top"
                  escala="max-sm:scale-[2.7] max-sm:origin-[4%_35%] sm:scale-100"
                />
                <figcaption className="mt-3 text-xs text-muted-foreground">
                  Na prévia: catálogo ativo exibindo valores em reais, duração e exigência de sinal Pix antes da reserva.
                </figcaption>
              </figure>
            </article>

            <article data-revelar className="flex flex-col justify-between rounded-xl border bg-card p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span className="font-semibold uppercase tracking-wider text-primary">
                    Depois da escolha
                  </span>
                  <span>Aprovação manual</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight">
                  Do Pix à confirmação, sem perder o controle.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  O cliente solicita a vaga. Você confere o recebimento do Pix diretamente no extrato do seu banco e aprova com um clique.
                </p>
                <div className="mt-4 mb-6 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="rounded-md bg-muted px-2 py-1 font-medium text-foreground">
                    1. Pedido recebido
                  </span>
                  <span aria-hidden="true">→</span>
                  <span className="rounded-md bg-muted px-2 py-1 font-medium text-foreground">
                    2. Pix na sua conta
                  </span>
                  <span aria-hidden="true">→</span>
                  <span className="rounded-md bg-primary/10 px-2 py-1 font-medium text-primary">
                    3. Você confirma
                  </span>
                </div>
              </div>
              <figure className="mt-auto">
                <MolduraProduto
                  alt="Diálogo de confirmação de reserva após a conferência do pagamento"
                  imagemClara="/prints/pagamento-claro-v2.webp"
                  imagemEscura="/prints/pagamento-escuro-v2.webp"
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  aspecto="aspect-[16/11]"
                  posicao="object-[center_48%]"
                  escala="max-sm:scale-[2.2] sm:scale-130"
                />
                <figcaption className="mt-3 text-xs text-muted-foreground">
                  Na prévia: decisão de confirmação após conferir o pagamento informado.
                </figcaption>
              </figure>
            </article>
          </div>
        </section>

        <section
          id="precos"
          className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:items-start lg:gap-20 lg:px-8"
        >
          <div data-revelar>
            <p className="text-sm font-semibold text-muted-foreground">
              Um plano, {ofertaNovaAtiva ? "duas formas de pagar" : "sem comissão por atendimento"}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Seu trabalho tem valor.
              <br />
              Sua agenda tem preço fixo.
            </h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">
              Experimente todos os recursos por 14 dias, contados a partir do
              primeiro salvamento do seu perfil. Para continuar depois do teste,{" "}
              {ofertaNovaAtiva
                ? "escolha entre a cobrança mensal e a anual. Não cobramos comissão por atendimento."
                : "assine o plano mensal. Não cobramos comissão por atendimento."}
            </p>
            <div className="mt-7 flex gap-3 border-t pt-6">
              <ShieldCheckIcon
                className="mt-0.5 size-5 shrink-0"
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
          <div
            data-revelar
            className="rounded-xl border border-primary/30 bg-card p-6 sm:p-8"
          >
            <h3 className="font-display text-xl font-semibold">Todos os recursos incluídos</h3>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border p-4">
                <p className="text-sm font-semibold">Mensal</p>
                <p className="mt-2 flex flex-wrap items-baseline gap-1">
                  <strong className="font-display text-3xl font-semibold tracking-tight">
                    {formatarDinheiro(mensal.precoCentavos)}
                  </strong>
                  <span className="text-sm text-muted-foreground">/mês</span>
                </p>
                <p className="mt-2 text-sm text-muted-foreground">Cobrado todo mês. Cancele a renovação quando quiser.</p>
              </div>
              {ofertaNovaAtiva ? (
                <div className="rounded-lg border border-primary/40 bg-primary/5 p-4">
                  <p className="text-sm font-semibold">Anual · economize {formatarDinheiro(PLANO_ANUAL.economiaAnualCentavos)} em 12 meses</p>
                  <p className="mt-2 flex flex-wrap items-baseline gap-1">
                    <strong className="font-display text-3xl font-semibold tracking-tight">
                      {formatarDinheiro(PLANO_ANUAL.precoMensalEquivalenteCentavos)}
                    </strong>
                    <span className="text-sm text-muted-foreground">/mês, em média</span>
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Você paga {formatarDinheiro(PLANO_ANUAL.precoCentavos)} por 12 meses de acesso. A cobrança se repete a cada ano até você cancelar.
                  </p>
                </div>
              ) : null}
            </div>
            <ul className="my-7 grid gap-3 border-y py-6 text-sm">
              {[
                "Perfil público e link para agendamento",
                "Catálogo de serviços, preços e regras de cobrança",
                "Agenda com bloqueios e aprovação de reservas",
                "Registro de Pix, sinal e pagamento presencial",
                "Lembretes por e-mail e resumo financeiro",
              ].map((texto) => (
                <li key={texto} className="flex gap-3">
                  <CheckIcon
                    className="size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  {texto}
                </li>
              ))}
            </ul>
            <Button asChild size="lg" className="h-12 w-full text-base">
              <Link href="/cadastro">
                Criar meu perfil grátis
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              14 dias de teste. Sem cartão para começar.
            </p>
            <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
              Assinatura {ofertaNovaAtiva ? "mensal ou anual" : "mensal"} processada pelo Stripe.{" "}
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
