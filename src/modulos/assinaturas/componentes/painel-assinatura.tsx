"use client";

import {
  AlertTriangleIcon,
  BadgeCheckIcon,
  CheckCircle2Icon,
  CheckIcon,
  Clock3Icon,
  CopyIcon,
  CreditCardIcon,
  LoaderCircleIcon,
  PauseCircleIcon,
  QrCodeIcon,
  RefreshCwIcon,
  XCircleIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/componentes/ui/dialog";
import {
  cancelarAssinaturaAction,
  consultarStatusPagamentoPixAction,
  gerarPixAssinaturaAction,
  iniciarCheckoutAssinaturaAction,
} from "@/modulos/assinaturas/acoes";
import type {
  AssinaturaDTO,
  DadosPixAssinaturaDTO,
  EstadoAssinatura,
} from "@/modulos/assinaturas/contratos";
import { PLANO_ANUAL, PLANO_MENSAL, type CicloAssinatura } from "@/modulos/assinaturas/plano";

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
      "A renovação ainda não foi confirmada. Confira a cobrança na sua conta Mercado Pago.",
    classe: "bg-warning-muted text-warning border-warning/30",
    Icone: PauseCircleIcon,
  },
  CANCELAMENTO_AGENDADO: {
    rotulo: "Cancelamento agendado",
    descricao:
      "A renovação foi desativada. O acesso segue liberado até o final do período já pago.",
    classe: "bg-warning-muted text-warning border-warning/30",
    Icone: Clock3Icon,
  },
  INATIVA: {
    rotulo: "Plano inativo",
    descricao:
      "Seus agendamentos públicos estão pausados. Assine para voltar a receber reservas.",
    classe: "bg-destructive/10 text-destructive border-destructive/20",
    Icone: XCircleIcon,
  },
};

const beneficiosInclusos = [
  "Página de agendamentos online 24/7 com link exclusivo na bio",
  "Proteção contra dois clientes reservarem o mesmo horário",
  "Registro de cobrança externa por Pix, com conferência do profissional",
  "Gestão completa de horários, folgas e bloqueios de agenda",
  "Atalho para conversar diretamente com o cliente pelo WhatsApp",
  "Lembretes e avisos automatizados",
  "Painel com métricas de atendimentos",
];

export function PainelAssinatura({
  assinatura,
  ofertaNovaAtiva = false,
}: Readonly<{ assinatura: AssinaturaDTO; ofertaNovaAtiva?: boolean }>) {
  const router = useRouter();
  const [pendente, iniciarTransicao] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [confirmandoCancelamento, setConfirmandoCancelamento] = useState(false);
  const [sucessoCancelamento, setSucessoCancelamento] = useState(false);

  // Estados do Modal Pix
  const [dadosPix, setDadosPix] = useState<DadosPixAssinaturaDTO | null>(null);
  const [pixModalAberto, setPixModalAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [verificandoPix, setVerificandoPix] = useState(false);
  const [pixPagoSucesso, setPixPagoSucesso] = useState(false);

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

  function redirecionar(ciclo: CicloAssinatura) {
    setErro(null);
    iniciarTransicao(async () => {
      try {
        const resultado = await iniciarCheckoutAssinaturaAction({ ciclo });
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

  function gerarPix(ciclo: CicloAssinatura) {
    setErro(null);
    setCopiado(false);
    setPixPagoSucesso(false);
    iniciarTransicao(async () => {
      try {
        const resultado = await gerarPixAssinaturaAction({ ciclo });
        if (!resultado.sucesso) {
          setErro(resultado.erro.mensagem);
          return;
        }
        setDadosPix(resultado.dados);
        setPixModalAberto(true);
      } catch {
        setErro("Não foi possível gerar o Pix. Tente novamente em alguns instantes.");
      }
    });
  }

  async function copiarChavePix() {
    if (!dadosPix?.qrCode) return;
    try {
      await navigator.clipboard.writeText(dadosPix.qrCode);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      setCopiado(false);
    }
  }

  const verificarStatusPix = useCallback(
    async (pagamentoId: string) => {
      if (verificandoPix || pixPagoSucesso) return;
      setVerificandoPix(true);
      try {
        const resultado = await consultarStatusPagamentoPixAction({ pagamentoId });
        if (resultado.sucesso && resultado.dados.pago) {
          setPixPagoSucesso(true);
          setTimeout(() => {
            setPixModalAberto(false);
            router.refresh();
            window.location.reload();
          }, 1800);
        }
      } catch {
        // Ignora erro em polling
      } finally {
        setVerificandoPix(false);
      }
    },
    [verificandoPix, pixPagoSucesso, router],
  );

  useEffect(() => {
    if (!pixModalAberto || !dadosPix || pixPagoSucesso) return;
    const interval = setInterval(() => {
      verificarStatusPix(dadosPix.pagamentoId);
    }, 4000);
    return () => clearInterval(interval);
  }, [pixModalAberto, dadosPix, pixPagoSucesso, verificarStatusPix]);

  function cancelarPlano() {
    setErro(null);
    iniciarTransicao(async () => {
      try {
        const resultado = await cancelarAssinaturaAction();
        if (!resultado.sucesso) {
          setErro(resultado.erro.mensagem);
          return;
        }
        setConfirmandoCancelamento(false);
        setSucessoCancelamento(true);
      } catch {
        setErro("Não foi possível cancelar o plano. Tente novamente em alguns instantes.");
      }
    });
  }

  const gerenciar =
    !isVitalicio &&
    assinatura.cobrancaMercadoPago &&
    (assinatura.estado === "ATIVA" ||
      assinatura.estado === "PAGAMENTO_ATRASADO" ||
      assinatura.estado === "CANCELAMENTO_AGENDADO");
  const podeAssinar = assinatura.estado === "TESTE_ATIVO" || assinatura.estado === "INATIVA";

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
                  : assinatura.estado === "ATIVA"
                    ? "Sua assinatura está ativa"
                    : "Seu plano está aqui"}
          </CardTitle>
          <CardDescription>{estado.descricao}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {podeAssinar && ofertaNovaAtiva ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col rounded-lg border p-4 bg-card">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Mensal</p>
                  <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 bg-emerald-500/10 text-xs">
                    Liberação imediata
                  </Badge>
                </div>
                <p className="mt-2 font-display text-3xl font-semibold">
                  {formatarDinheiro(PLANO_MENSAL.precoCentavos)}
                  <span className="ml-1 font-sans text-sm font-normal text-muted-foreground">
                    /mês
                  </span>
                </p>
                <p className="mt-2 grow text-sm text-muted-foreground">
                  Acesso liberado por 30 dias. Pague no Pix com ativação na hora ou assine no cartão com renovação automática.
                </p>
                <div className="mt-5 space-y-2">
                  <Button
                    onClick={() => gerarPix("MENSAL")}
                    disabled={pendente}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                  >
                    {pendente ? <LoaderCircleIcon className="size-4 animate-spin" /> : <QrCodeIcon className="size-4" />}
                    Pagar no Pix (R$ 39,90)
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => redirecionar("MENSAL")}
                    disabled={pendente}
                    className="w-full gap-2 text-xs"
                  >
                    {pendente ? <LoaderCircleIcon className="size-4 animate-spin" /> : <CreditCardIcon className="size-4" />}
                    Assinar mensal no cartão
                  </Button>
                </div>
              </div>

              <div className="flex flex-col rounded-lg border border-primary/40 bg-primary/5 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Anual</p>
                  <Badge variant="default" className="text-xs">
                    Economize {formatarDinheiro(PLANO_ANUAL.economiaAnualCentavos)}
                  </Badge>
                </div>
                <p className="mt-2 font-display text-3xl font-semibold">
                  {formatarDinheiro(PLANO_ANUAL.precoMensalEquivalenteCentavos)}
                  <span className="ml-1 font-sans text-sm font-normal text-muted-foreground">
                    /mês, em média
                  </span>
                </p>
                <p className="mt-2 grow text-sm text-muted-foreground">
                  Você paga {formatarDinheiro(PLANO_ANUAL.precoCentavos)} por 12 meses de acesso (365 dias). Pague no Pix ou assine no cartão.
                </p>
                <div className="mt-5 space-y-2">
                  <Button
                    onClick={() => gerarPix("ANUAL")}
                    disabled={pendente}
                    className="w-full gap-2"
                  >
                    {pendente ? <LoaderCircleIcon className="size-4 animate-spin" /> : <QrCodeIcon className="size-4" />}
                    Pagar no Pix (R$ 358,80)
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => redirecionar("ANUAL")}
                    disabled={pendente}
                    className="w-full gap-2 text-xs bg-background/60"
                  >
                    {pendente ? <LoaderCircleIcon className="size-4 animate-spin" /> : <CreditCardIcon className="size-4" />}
                    Assinar anual no cartão
                  </Button>
                </div>
              </div>
            </div>
          ) : podeAssinar ? (
            <p className="flex flex-wrap items-baseline gap-2">
              <strong className="font-display text-4xl font-semibold">
                {formatarDinheiro(PLANO_MENSAL.precoCentavos)}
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
                  ? "Confira seu pagamento no Mercado Pago ou fale com o suporte."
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
              {gerenciar ? (
                <div className="space-y-3">
                  {assinatura.estado === "PAGAMENTO_ATRASADO" ? (
                    <p className="text-sm text-muted-foreground">Verifique o pagamento no Mercado Pago. Se precisar de ajuda, <Link href="/contato" className="underline">fale conosco</Link>.</p>
                  ) : assinatura.estado === "CANCELAMENTO_AGENDADO" ? (
                    <p className="text-sm text-muted-foreground">A renovação já foi cancelada. Seu acesso segue até a data indicada ao lado.</p>
                  ) : confirmandoCancelamento ? (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 space-y-3">
                      <p className="text-sm font-medium text-destructive">
                        Deseja cancelar a renovação da sua assinatura?
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Seu acesso permanecerá ativo até o final do período vigente. Nenhuma nova cobrança será realizada no Mercado Pago.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={pendente}
                          onClick={cancelarPlano}
                        >
                          {pendente ? (
                            <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
                          ) : null}
                          Confirmar cancelamento
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={pendente}
                          onClick={() => setConfirmandoCancelamento(false)}
                        >
                          Manter plano ativo
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        variant="outline"
                        disabled={pendente}
                        size="lg"
                        className="w-full sm:w-auto"
                        onClick={() => setConfirmandoCancelamento(true)}
                      >
                        {pendente ? (
                          <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
                        ) : (
                          <CreditCardIcon aria-hidden="true" />
                        )}
                        Cancelar renovação
                      </Button>
                    </div>
                  )}
                </div>
              ) : assinatura.estado === "ATIVA" && !assinatura.cobrancaMercadoPago ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-3 shadow-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="rounded-full bg-emerald-500/20 p-1.5 text-emerald-600 dark:text-emerald-400">
                        <BadgeCheckIcon className="size-5" />
                      </div>
                      <div>
                        <p className="text-base font-semibold text-foreground">Plano Ativo via Pix</p>
                        <p className="text-xs text-muted-foreground">
                          Acesso completo liberado sem renovação automática no cartão de crédito
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg bg-background/80 p-3.5 border border-emerald-500/20 space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        Acesso liberado até
                      </p>
                      <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                        {assinatura.fimPeriodoAtual
                          ? formatarDataHora(assinatura.fimPeriodoAtual, assinatura.fusoHorario)
                          : "Período vigente"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {assinatura.fimTeste && new Date(assinatura.fimTeste) > new Date(assinatura.inicioTeste)
                          ? "O seu período de teste grátis foi somado integralmente aos dias contratados."
                          : "Seus agendamentos online continuam recebendo clientes normalmente."}
                      </p>
                    </div>

                    <div className="pt-1 flex flex-wrap gap-2.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => gerarPix("MENSAL")}
                        disabled={pendente}
                        className="gap-1.5 text-xs bg-background/80 hover:bg-background"
                      >
                        <QrCodeIcon className="size-3.5 text-emerald-600" />
                        Adicionar +30 dias via Pix
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => gerarPix("ANUAL")}
                        disabled={pendente}
                        className="gap-1.5 text-xs bg-background/80 hover:bg-background"
                      >
                        <QrCodeIcon className="size-3.5 text-primary" />
                        Adicionar +365 dias via Pix (Economize)
                      </Button>
                    </div>
                  </div>
                </div>
              ) : podeAssinar && !ofertaNovaAtiva ? (
                <p className="text-sm text-muted-foreground">A contratação estará disponível quando a integração de pagamento for configurada.</p>
              ) : null}

              {sucessoCancelamento ? (
                <Alert variant="default" className="border-success/30 bg-success/5 text-success">
                  <BadgeCheckIcon className="size-4" />
                  <AlertTitle>Renovação cancelada com sucesso</AlertTitle>
                  <AlertDescription className="text-xs text-muted-foreground">
                    Sua assinatura não será mais renovada. {assinatura.fimPeriodoAtual && new Date(assinatura.fimPeriodoAtual) > new Date()
                      ? "Você continuará com acesso até o término do período já pago."
                      : "Seu acesso foi encerrado."}
                  </AlertDescription>
                </Alert>
              ) : null}

              <p className="text-sm text-muted-foreground">
                {gerenciar
                  ? "Cobrança e pagamentos processados com segurança via Mercado Pago."
                  : podeAssinar
                    ? "O teste dura 14 dias após salvar o perfil. A assinatura pode ser contratada via Pix ou Cartão de Crédito."
                    : "Seu acesso permanece disponível conforme as condições da sua conta."}
              </p>
              <p className="text-xs text-muted-foreground">
                Cancele a renovação quando quiser diretamente no painel. Solicite reembolso nos 7 dias após a contratação inicial,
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
              <AlertTitle>Não foi possível processar a solicitação</AlertTitle>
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
            <div className="border-t pt-4 rounded-md bg-emerald-500/5 -mx-4 px-4 py-3 border border-emerald-500/20">
              <dt className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <BadgeCheckIcon className="size-4" />
                {assinatura.estado === "CANCELAMENTO_AGENDADO"
                  ? "Acesso até"
                  : "Acesso liberado até"}
              </dt>
              <dd className="mt-1 font-semibold text-base text-foreground">
                {formatarDataHora(
                  assinatura.fimPeriodoAtual,
                  assinatura.fusoHorario,
                )}
              </dd>
              <p className="mt-1 text-xs text-muted-foreground">
                {assinatura.cobrancaMercadoPago
                  ? "Renovação automática no cartão"
                  : "Pagamento único via Pix"}
              </p>
            </div>
          ) : null}
        </dl>
      </aside>

      <Dialog open={pixModalAberto} onOpenChange={setPixModalAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl">
              <QrCodeIcon className="size-5 text-primary" />
              Pague com Pix
            </DialogTitle>
            <DialogDescription>
              Escaneie o QR Code ou copie o código Pix abaixo no app do seu banco. A liberação do seu plano é imediata.
            </DialogDescription>
          </DialogHeader>

          {dadosPix ? (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-2.5">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Plano {dadosPix.ciclo === "ANUAL" ? "Anual (365 dias)" : "Mensal (30 dias)"}
                  </p>
                  <p className="text-lg font-bold text-foreground">
                    {formatarDinheiro(dadosPix.valorCentavos)}
                  </p>
                </div>
                <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 bg-emerald-500/10 text-xs">
                  Liberação imediata
                </Badge>
              </div>

              {pixPagoSucesso ? (
                <div className="rounded-xl border border-success/30 bg-success/10 p-6 text-center space-y-2">
                  <CheckCircle2Icon className="mx-auto size-12 text-success animate-bounce" />
                  <p className="font-semibold text-success text-base">Pagamento Confirmado!</p>
                  <p className="text-xs text-muted-foreground">
                    Seu plano foi ativado com sucesso. Atualizando seu painel...
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl border max-w-[220px] mx-auto shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`data:image/png;base64,${dadosPix.qrCodeBase64}`}
                      alt="QR Code Pix"
                      className="size-48 object-contain"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Pix Copia e Cola
                    </label>
                    <div className="flex gap-2">
                      <input
                        readOnly
                        value={dadosPix.qrCode}
                        className="font-mono text-xs w-full rounded-md border bg-muted/40 px-3 py-2 text-muted-foreground select-all truncate focus:outline-none"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={copiarChavePix}
                        className="shrink-0 gap-1.5"
                      >
                        {copiado ? (
                          <CheckIcon className="size-4 text-success" />
                        ) : (
                          <CopyIcon className="size-4" />
                        )}
                        {copiado ? "Copiado!" : "Copiar"}
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-2.5">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="relative flex size-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
                        <span className="relative inline-flex rounded-full size-2 bg-emerald-500"></span>
                      </span>
                      <span>Aguardando transferência...</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={verificandoPix}
                      onClick={() => verificarStatusPix(dadosPix.pagamentoId)}
                      className="text-xs h-7 gap-1.5"
                    >
                      {verificandoPix ? (
                        <LoaderCircleIcon className="size-3 animate-spin" />
                      ) : (
                        <RefreshCwIcon className="size-3" />
                      )}
                      Verificar
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
