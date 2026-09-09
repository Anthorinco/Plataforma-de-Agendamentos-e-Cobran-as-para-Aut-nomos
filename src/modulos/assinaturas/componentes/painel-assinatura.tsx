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
import { PLANO_MENSAL } from "@/modulos/assinaturas/plano";

const estados: Readonly<
  Record<
    EstadoAssinatura,
    { rotulo: string; descricao: string; classe: string; Icone: LucideIcon }
  >
> = {
  TESTE_ATIVO: {
    rotulo: "Teste gratuito",
    descricao: "Você tem acesso completo a todos os recursos durante o teste.",
    classe: "bg-muted text-muted-foreground border-border",
    Icone: Clock3Icon,
  },
  ATIVA: {
    rotulo: "Plano ativo",
    descricao:
      "Sua assinatura está ativa e você pode receber agendamentos normalmente.",
    classe: "bg-success/5 text-success border-success/25",
    Icone: BadgeCheckIcon,
  },
  PAGAMENTO_ATRASADO: {
    rotulo: "Pagamento pendente",
    descricao:
      "Houve uma tentativa de cobrança não autorizada. Atualize sua forma de pagamento.",
    classe: "bg-attention/5 text-attention border-attention/25",
    Icone: AlertTriangleIcon,
  },
  CANCELAMENTO_AGENDADO: {
    rotulo: "Cancelamento agendado",
    descricao: "Sua assinatura continuará ativa até o fim do período já pago.",
    classe: "bg-muted text-muted-foreground border-border",
    Icone: PauseCircleIcon,
  },
  INATIVA: {
    rotulo: "Plano inativo",
    descricao:
      "O painel está em modo somente leitura. Assine para voltar a receber agendamentos.",
    classe: "bg-attention/5 text-attention border-attention/25",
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
}: Readonly<{ assinatura: AssinaturaDTO }>) {
  const [pendente, iniciarTransicao] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const estado = estados[assinatura.estado];

  function redirecionar(tipo: "CHECKOUT" | "PORTAL") {
    setErro(null);
    iniciarTransicao(async () => {
      try {
        const resultado =
          tipo === "CHECKOUT"
            ? await iniciarCheckoutAssinaturaAction()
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
    assinatura.estado === "ATIVA" ||
    assinatura.estado === "PAGAMENTO_ATRASADO" ||
    assinatura.estado === "CANCELAMENTO_AGENDADO";

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card className="gap-5">
        <CardHeader>
          <Badge variant="outline" className={`mb-3 w-fit ${estado.classe}`}>
            <estado.Icone aria-hidden="true" />
            {estado.rotulo}
          </Badge>
          <CardTitle className="font-display text-2xl">
            {assinatura.somenteLeitura
              ? "Retome seus agendamentos"
              : assinatura.estado === "TESTE_ATIVO"
                ? "Conheça sua nova rotina"
                : "Seu plano está aqui"}
          </CardTitle>
          <CardDescription>{estado.descricao}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="flex flex-wrap items-baseline gap-2">
            <strong className="font-display text-4xl font-semibold">
              {formatarDinheiro(PLANO_MENSAL.precoCentavos)}
            </strong>
            <span className="text-muted-foreground">
              {PLANO_MENSAL.descricaoPreco}
            </span>
          </p>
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
          <div className="space-y-3 border-y py-5">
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
              Sem fidelidade. Reembolso em até 7 dias da contratação inicial,
              conforme a{" "}
              <Link href="/reembolso" className="underline underline-offset-4">
                política de reembolso
              </Link>
              .
            </p>
          </div>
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
          {assinatura.fimPeriodoAtual ? (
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
