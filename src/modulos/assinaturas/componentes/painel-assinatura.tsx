"use client";

import {
  AlertTriangleIcon,
  BadgeCheckIcon,
  CheckCircle2Icon,
  Clock3Icon,
  CreditCardIcon,
  LoaderCircleIcon,
  PauseCircleIcon,
  XCircleIcon,
  type LucideIcon,
} from "lucide-react";
import { useState, useTransition } from "react";

import { formatarDataHora, formatarDinheiro } from "@/compartilhado/formatacao";
import { combinarClasses } from "@/compartilhado/utils";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";
import {
  abrirPortalAssinaturaAction,
  iniciarCheckoutAssinaturaAction,
} from "@/modulos/assinaturas/acoes";
import type {
  AssinaturaDTO,
  EstadoAssinatura,
  PlanoAssinaturaDetalhes,
  PeriodicidadePlano,
} from "@/modulos/assinaturas/contratos";

const estados: Readonly<
  Record<
    EstadoAssinatura,
    { rotulo: string; descricao: string; classe: string; Icone: LucideIcon }
  >
> = {
  TESTE_ATIVO: {
    rotulo: "Período de Teste Grátis",
    descricao: "Você tem acesso completo a todos os recursos durante o teste.",
    classe:
      "bg-blue-500/10 text-blue-800 dark:text-blue-200 border-blue-500/30",
    Icone: Clock3Icon,
  },
  ATIVA: {
    rotulo: "Plano Ativo",
    descricao:
      "Sua assinatura está ativa e você pode receber agendamentos normalmente.",
    classe:
      "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-500/30",
    Icone: BadgeCheckIcon,
  },
  PAGAMENTO_ATRASADO: {
    rotulo: "Pagamento Pendente",
    descricao:
      "Houve uma tentativa de cobrança não autorizada. Atualize sua forma de pagamento.",
    classe:
      "bg-amber-500/10 text-amber-800 dark:text-amber-200 border-amber-500/30",
    Icone: AlertTriangleIcon,
  },
  CANCELAMENTO_AGENDADO: {
    rotulo: "Cancelamento Agendado",
    descricao: "Sua assinatura continuará ativa até o fim do período já pago.",
    classe:
      "bg-violet-500/10 text-violet-800 dark:text-violet-200 border-violet-500/30",
    Icone: PauseCircleIcon,
  },
  INATIVA: {
    rotulo: "Plano Inativo",
    descricao:
      "O painel está em modo somente leitura. Assine para voltar a receber agendamentos.",
    classe:
      "bg-rose-500/10 text-rose-800 dark:text-rose-200 border-rose-500/30",
    Icone: XCircleIcon,
  },
};

const planos = [
  {
    periodicidade: "MENSAL",
    nome: "Mensal",
    precoCentavos: 3_990,
    descricaoPreco: "por mês",
  },
  {
    periodicidade: "TRIMESTRAL",
    nome: "Trimestral",
    precoCentavos: 10_990,
    descricaoPreco: "a cada 3 meses",
    descontoDescricao: "Economize cerca de 8%",
  },
  {
    periodicidade: "ANUAL",
    nome: "Anual",
    precoCentavos: 39_900,
    descricaoPreco: "por ano, à vista",
    descontoDescricao: "Equivale a cerca de 2 meses grátis",
    popular: true,
  },
] satisfies readonly PlanoAssinaturaDetalhes[];

const mesesPorPlano: Readonly<Record<PeriodicidadePlano, number>> = {
  MENSAL: 1,
  TRIMESTRAL: 3,
  ANUAL: 12,
};

function formatarEquivalenteMensal(plano: PlanoAssinaturaDetalhes): string {
  const equivalente = Math.round(
    plano.precoCentavos / mesesPorPlano[plano.periodicidade],
  );
  return plano.periodicidade === "MENSAL"
    ? `${formatarDinheiro(equivalente)} por mês`
    : `Equivale a ${formatarDinheiro(equivalente)} por mês`;
}

const beneficiosInclusos = [
  "Página de agendamentos online 24/7 com link exclusivo na bio",
  "Proteção contra dois clientes reservarem o mesmo horário",
  "Registro de cobrança externa por Pix, com conferência do profissional",
  "Gestão completa de horários, folgas e bloqueios de agenda",
  "Atalho para conversar diretamente com o cliente pelo WhatsApp",
  "Lembretes de atendimento por e-mail",
  "Resumo de valores recebidos, pendentes e previstos",
];

export function PainelAssinatura({
  assinatura,
}: Readonly<{ assinatura: AssinaturaDTO }>) {
  const [periodicidadeSelecionada, setPeriodicidadeSelecionada] =
    useState<PeriodicidadePlano>("ANUAL");
  const [pendente, iniciarTransicao] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const estado = estados[assinatura.estado];

  function redirecionar(tipo: "CHECKOUT" | "PORTAL") {
    setErro(null);
    iniciarTransicao(async () => {
      try {
        const origem = window.location.origin;
        const resultado =
          tipo === "CHECKOUT"
            ? await iniciarCheckoutAssinaturaAction({
                periodicidade: periodicidadeSelecionada,
                urlSucesso: `${origem}/painel/assinatura?resultado=sucesso`,
                urlCancelamento: `${origem}/painel/assinatura?resultado=cancelado`,
              })
            : await abrirPortalAssinaturaAction({
                urlRetorno: `${origem}/painel/assinatura`,
              });
        if (!resultado.sucesso) {
          setErro(resultado.erro.mensagem);
          return;
        }
        window.location.assign(resultado.dados.url);
      } catch {
        setErro("Não foi possível abrir o pagamento. Tente novamente em alguns instantes.");
      }
    });
  }

  const planoEscolhido =
    planos.find((plano) => plano.periodicidade === periodicidadeSelecionada) ??
    planos[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        {/* STATUS ATUAL */}
        <Card className="shadow-sm">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-xl">Plano Profissional</CardTitle>
                <CardDescription className="mt-1">
                  Gerencie sua assinatura de forma segura e transparente através
                  do Stripe.
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className={`px-3 py-1 text-xs font-semibold ${estado.classe}`}
              >
                <estado.Icone className="mr-1.5 size-4" aria-hidden="true" /> {estado.rotulo}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="border-l-4 border-primary pl-4 py-1">
              <p className="font-semibold text-foreground">
                {estado.descricao}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Recebimento de novos agendamentos:{" "}
                <strong
                  className={
                    assinatura.receberNovasReservas
                      ? "text-emerald-600"
                      : "text-rose-600"
                  }
                >
                  {assinatura.receberNovasReservas ? "Liberado" : "Bloqueado"}
                </strong>
              </p>
            </div>

            {assinatura.somenteLeitura ? (
              <Alert variant="destructive">
                <AlertTriangleIcon aria-hidden="true" />
                <AlertTitle>Painel em modo somente leitura</AlertTitle>
                <AlertDescription>
                  Seus dados continuam salvos, mas para voltar a receber novos
                  agendamentos escolha um dos planos abaixo.
                </AlertDescription>
              </Alert>
            ) : null}

            {erro ? (
              <Alert variant="destructive" aria-live="polite">
                <AlertTriangleIcon aria-hidden="true" />
                <AlertTitle>Não foi possível iniciar o pagamento</AlertTitle>
                <AlertDescription>{erro}</AlertDescription>
              </Alert>
            ) : null}
          </CardContent>
        </Card>

        {/* SELETOR DE PERIODICIDADE DE PLANO */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">
              Escolha a periodicidade do seu plano
            </CardTitle>
            <CardDescription>
              Todos os planos incluem 100% dos recursos do sistema sem nenhuma
              taxa oculta.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* CARDS DE ESCOLHA */}
            <div className="grid gap-3 sm:grid-cols-3">
              {planos.map((plano) => {
                const selecionado = periodicidadeSelecionada === plano.periodicidade;
                return (
                  <button
                    key={plano.periodicidade}
                    type="button"
                    aria-pressed={selecionado}
                    onClick={() => setPeriodicidadeSelecionada(plano.periodicidade)}
                    className={combinarClasses(
                      "relative flex min-h-32 flex-col justify-between rounded-xl border p-4 text-left transition-[color,background-color,border-color,box-shadow]",
                      selecionado
                        ? "border-primary bg-primary/5 ring-2 ring-primary shadow-sm"
                        : "hover:border-primary/50 hover:bg-accent/30",
                    )}
                  >
                    {plano.descontoDescricao ? (
                      <span
                        className={combinarClasses(
                          "absolute -top-2.5 right-3 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                          plano.popular
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-emerald-600 text-white",
                        )}
                      >
                        {plano.descontoDescricao}
                      </span>
                    ) : null}

                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-foreground">
                          {plano.nome}
                        </span>
                        {selecionado ? (
                          <CheckCircle2Icon className="size-4 text-primary" aria-hidden="true" />
                        ) : (
                          <span className="size-4 rounded-full border border-muted-foreground/30" aria-hidden="true" />
                        )}
                      </div>
                      <p className="mt-3 font-display text-2xl font-bold text-foreground">
                        {formatarDinheiro(plano.precoCentavos)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {plano.descricaoPreco}
                      </p>
                    </div>

                    <p className="mt-3 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      {formatarEquivalenteMensal(plano)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* LISTA DE BENEFÍCIOS */}
            <div className="rounded-xl border bg-muted/20 p-4">
              <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground mb-3">
                Incluído no plano {planoEscolhido.nome}:
              </p>
              <ul className="grid gap-2 text-xs sm:grid-cols-2">
                {beneficiosInclusos.map((beneficio) => (
                  <li
                    key={beneficio}
                    className="flex items-start gap-2 text-muted-foreground"
                  >
                    <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{beneficio}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* BOTÕES DE AÇÃO */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                onClick={() => redirecionar("CHECKOUT")}
                disabled={pendente}
                size="lg"
                className="gap-2 font-semibold shadow-sm"
              >
                {pendente ? (
                  <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCardIcon aria-hidden="true" />
                )}
                {assinatura.estado === "ATIVA"
                  ? `Mudar para plano ${planoEscolhido.nome}`
                  : `Assinar plano ${planoEscolhido.nome} (${formatarDinheiro(planoEscolhido.precoCentavos)})`}
              </Button>

              <Button
                variant="outline"
                onClick={() => redirecionar("PORTAL")}
                disabled={pendente}
                size="lg"
              >
                Gerenciar cartão / Faturas
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* DATAS E CICLO */}
      <Card className="shadow-sm lg:self-start">
        <CardHeader>
          <CardTitle className="text-base">Ciclo da sua Assinatura</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-muted-foreground uppercase">
                Início do Período
              </dt>
              <dd className="mt-1 font-semibold text-foreground">
                {formatarDataHora(
                  assinatura.inicioTeste,
                  assinatura.fusoHorario,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground uppercase">
                Término do Teste Grátis
              </dt>
              <dd className="mt-1 font-semibold text-foreground">
                {formatarDataHora(assinatura.fimTeste, assinatura.fusoHorario)}
              </dd>
            </div>
            {assinatura.fimPeriodoAtual ? (
              <div className="border-t pt-3">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Próxima Renovação
                </dt>
                <dd className="mt-1 font-semibold text-foreground">
                  {formatarDataHora(
                    assinatura.fimPeriodoAtual,
                    assinatura.fusoHorario,
                  )}
                </dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
