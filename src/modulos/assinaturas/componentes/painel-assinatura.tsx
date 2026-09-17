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
import Link from "next/link";
import { useState, useTransition } from "react";

import { formatarDataHora, formatarDinheiro } from "@/compartilhado/formatacao";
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
} from "@/modulos/assinaturas/contratos";
import { PLANO_ANUAL, PLANO_MENSAL, PLANO_MENSAL_LEGADO, type CicloAssinatura } from "@/modulos/assinaturas/plano";

const estados: Readonly<
  Record<
    EstadoAssinatura,
    { rotulo: string; descricao: string; classe: string; Icone: LucideIcon }
  >
> = {
  TESTE_ATIVO: {
    rotulo: "Teste gratuito",
    descricao: "Você tem acesso completo a todos os recursos durante o teste.",
    classe: "bg-muted/60 text-muted-foreground border-border",
    Icone: Clock3Icon,
  },
  ATIVA: {
    rotulo: "Plano ativo",
    descricao:
      "Sua assinatura está ativa e você pode receber agendamentos normalmente.",
    classe: "bg-success-muted text-success border-success/30",
    Icone: BadgeCheckIcon,
  },
  PAGAMENTO_ATRASADO: {
    rotulo: "Pagamento pendente",
    descricao:
      "Houve uma tentativa de cobrança não autorizada. Atualize sua forma de pagamento.",
    classe: "bg-attention-muted text-attention border-attention/30",
    Icone: AlertTriangleIcon,
  },
  CANCELAMENTO_AGENDADO: {
    rotulo: "Cancelamento agendado",
    descricao: "Sua assinatura continuará ativa até o fim do período já pago.",
    classe: "bg-muted/60 text-muted-foreground border-border",
    Icone: PauseCircleIcon,
  },
  INATIVA: {
    rotulo: "Plano inativo",
    descricao:
      "O painel está em modo somente leitura. Assine para voltar a receber agendamentos.",
    classe: "bg-attention-muted text-attention border-attention/30",
    Icone: XCircleIcon,
  },
};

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
  ofertaNovaAtiva = false,
}: Readonly<{ assinatura: AssinaturaDTO; ofertaNovaAtiva?: boolean }>) {
  const [pendente, iniciarTransicao] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const isVitalicio =
    assinatura.estado === "ATIVA" &&
    Boolean(
      assinatura.fimPeriodoAtual &&
        new Date(assinatura.fimPeriodoAtual).getFullYear() >= 2090,
    );

  const estado = isVitalicio
    ? {
        rotulo: "Acesso vitalício",
        descricao:
          "Sua conta possui acesso ilimitado e permanente a todos os recursos.",
        classe: "bg-success-muted text-success border-success/30",
        Icone: BadgeCheckIcon,
      }
    : estados[assinatura.estado];

  function redirecionar(tipo: "CHECKOUT" | "PORTAL", ciclo: CicloAssinatura = "MENSAL") {
    setErro(null);
    iniciarTransicao(async () => {
      try {
        const resultado =
          tipo === "CHECKOUT"
            ? await iniciarCheckoutAssinaturaAction({ ciclo })
            : await abrirPortalAssinaturaAction();
        if (!resultado.sucesso) {
          setErro(resultado.erro.mensagem);
          return;
        }
        window.location.assign(resultado.dados.url);
      } catch {
        setErro(
          "Não foi possível abrir o pagamento. Tente novamente em alguns instantes.",
        );
      }
    });
  }

  const gerenciar =
    !isVitalicio &&
    (assinatura.estado === "ATIVA" ||
      assinatura.estado === "PAGAMENTO_ATRASADO" ||
      assinatura.estado === "CANCELAMENTO_AGENDADO");

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card className="gap-5">
        <CardHeader>
          <Badge variant="outline" className={`mb-3 w-fit ${estado.classe}`}>
            <estado.Icone aria-hidden="true" />
            {estado.rotulo}
          </Badge>
          <CardTitle className="font-display text-2xl">
            {isVitalicio
              ? "Acesso vitalício liberado"
              : assinatura.somenteLeitura
                ? "Retome seus agendamentos"
                : assinatura.estado === "TESTE_ATIVO"
                  ? "Conheça sua nova rotina"
                  : "Seu plano está aqui"}
          </CardTitle>
          <CardDescription>{estado.descricao}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {!gerenciar && ofertaNovaAtiva ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col rounded-lg border p-4">
                <p className="text-sm font-semibold">Mensal</p>
                <p className="mt-2 font-display text-3xl font-semibold">
                  {formatarDinheiro(PLANO_MENSAL.precoCentavos)}<span className="ml-1 font-sans text-sm font-normal text-muted-foreground">/mês</span>
                </p>
                <p className="mt-2 grow text-sm text-muted-foreground">Cobrado todo mês. Cancele a renovação quando quiser.</p>
                <Button variant="outline" onClick={() => redirecionar("CHECKOUT", "MENSAL")} disabled={pendente} className="mt-5 w-full">
                  Assinar mensal
                </Button>
              </div>
              <div className="flex flex-col rounded-lg border border-primary/40 bg-primary/5 p-4">
                <p className="text-sm font-semibold">Anual · economize {formatarDinheiro(PLANO_ANUAL.economiaAnualCentavos)} em 12 meses</p>
                <p className="mt-2 font-display text-3xl font-semibold">
                  {formatarDinheiro(PLANO_ANUAL.precoMensalEquivalenteCentavos)}<span className="ml-1 font-sans text-sm font-normal text-muted-foreground">/mês, em média</span>
                </p>
                <p className="mt-2 grow text-sm text-muted-foreground">
                  Você paga {formatarDinheiro(PLANO_ANUAL.precoCentavos)} por 12 meses de acesso. A cobrança se repete a cada ano até você cancelar.
                </p>
                <Button onClick={() => redirecionar("CHECKOUT", "ANUAL")} disabled={pendente} className="mt-5 w-full">
                  Assinar anual
                </Button>
              </div>
            </div>
          ) : !gerenciar ? (
            <p className="flex flex-wrap items-baseline gap-2">
              <strong className="font-display text-4xl font-semibold">
                {formatarDinheiro(PLANO_MENSAL_LEGADO.precoCentavos)}
              </strong>
              <span className="text-muted-foreground">por mês</span>
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">
            Novos agendamentos:{" "}
            <strong className="text-foreground">
              {assinatura.receberNovasReservas
                ? "liberados"
                : "indisponíveis até regularizar o plano"}
            </strong>
            .
          </p>
          {assinatura.somenteLeitura ? (
            <Alert variant="warning">
              <AlertTriangleIcon aria-hidden="true" />
              <AlertTitle>Painel em modo somente leitura</AlertTitle>
              <AlertDescription>
                Seus dados continuam salvos.{" "}
                {gerenciar
                  ? "Atualize a cobrança para voltar a fazer alterações."
                  : "Assine para voltar a fazer alterações e receber reservas."}
              </AlertDescription>
            </Alert>
          ) : null}
          {isVitalicio ? (
            <div className="rounded-lg border border-success/25 bg-success/5 p-5 text-sm">
              <p className="font-semibold text-success">Plano Vitalício Ativo</p>
              <p className="mt-1.5 text-muted-foreground leading-relaxed">
                Esta conta possui acesso permanente e ilimitado a todos os recursos da plataforma. Não há cobranças periódicas, faturas ou renovações necessárias.
              </p>
            </div>
          ) : (
            <div className="space-y-3 border-y py-5">
              {gerenciar || !ofertaNovaAtiva ? (
                <Button
                  onClick={() => redirecionar(gerenciar ? "PORTAL" : "CHECKOUT")}
                  disabled={pendente}
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  {pendente ? (
                    <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCardIcon aria-hidden="true" />
                  )}
                  {gerenciar
                    ? assinatura.estado === "PAGAMENTO_ATRASADO"
                      ? "Atualizar pagamento"
                      : "Gerenciar assinatura"
                    : "Assinar plano mensal"}
                </Button>
              ) : null}
              {!gerenciar && assinatura.estado === "INATIVA" ? (
                <Button
                  variant="ghost"
                  disabled={pendente}
                  onClick={() => redirecionar("PORTAL")}
                >
                  Consultar faturas anteriores
                </Button>
              ) : null}
              <p className="text-sm text-muted-foreground">
                {gerenciar
                  ? "Cartão, faturas e cancelamento no portal do Stripe."
                  : "O teste dura 14 dias após salvar o perfil. A assinatura é contratada separadamente."}
              </p>
              <p className="text-xs text-muted-foreground">
                Cancele a renovação quando quiser. Solicite reembolso nos 7 dias após a contratação inicial,
                conforme a{" "}
                <Link href="/reembolso" className="underline underline-offset-4">
                  política de reembolso
                </Link>
                .
              </p>
            </div>
          )}
          {erro ? (
            <Alert variant="destructive" aria-live="polite">
              <AlertTriangleIcon aria-hidden="true" />
              <AlertTitle>Não foi possível abrir a cobrança</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          ) : null}
          <details>
            <summary className="cursor-pointer text-sm font-semibold">
              Recursos incluídos no plano
            </summary>
            <ul className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {beneficiosInclusos.map((beneficio) => (
                <li
                  key={beneficio}
                  className="flex gap-2 text-muted-foreground"
                >
                  <CheckCircle2Icon
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  {beneficio}
                </li>
              ))}
            </ul>
          </details>
        </CardContent>
      </Card>
      <aside className="self-start rounded-lg border bg-card p-6">
        <h2 className="font-display font-semibold">Datas do seu plano</h2>
        <dl className="mt-5 grid gap-5 text-sm">
          <div>
            <dt className="text-muted-foreground">Início do teste</dt>
            <dd className="mt-1 font-medium">
              {formatarDataHora(assinatura.inicioTeste, assinatura.fusoHorario)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Fim do teste gratuito</dt>
            <dd className="mt-1 font-medium">
              {formatarDataHora(assinatura.fimTeste, assinatura.fusoHorario)}
            </dd>
          </div>
          {isVitalicio ? (
            <div className="border-t pt-4">
              <dt className="text-muted-foreground">Validade do plano</dt>
              <dd className="mt-1 font-semibold text-success">
                Vitalício (Permanente)
              </dd>
            </div>
          ) : assinatura.fimPeriodoAtual ? (
            <div className="border-t pt-4">
              <dt className="text-muted-foreground">
                {assinatura.estado === "CANCELAMENTO_AGENDADO"
                  ? "Acesso até"
                  : "Fim do período atual"}
              </dt>
              <dd className="mt-1 font-medium">
                {formatarDataHora(
                  assinatura.fimPeriodoAtual,
                  assinatura.fusoHorario,
                )}
              </dd>
            </div>
          ) : null}
        </dl>
      </aside>
    </div>
  );
}
