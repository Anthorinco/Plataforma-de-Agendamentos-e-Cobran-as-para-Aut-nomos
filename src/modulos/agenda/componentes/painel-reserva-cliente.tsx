"use client";

import {
  CalendarClockIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  ClipboardIcon,
  LoaderCircleIcon,
  MessageCircleIcon,
  StarIcon,
} from "lucide-react";
import Link from "next/link";
import Script from "next/script";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import type {
  ErroActionDTO,
  ResultadoAction,
} from "@/compartilhado/contratos-action";
import {
  formatarDataHora,
  formatarDinheiro,
  formatarHora,
} from "@/compartilhado/formatacao";
import { criarControleUltimaResposta } from "@/compartilhado/ultima-resposta";
import { combinarClasses } from "@/compartilhado/utils";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Button } from "@/componentes/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/componentes/ui/dialog";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import { Textarea } from "@/componentes/ui/textarea";
import {
  calcularHorariosDisponiveisAction,
  informarPagamentoAction,
  obterReservaPublicaAction,
  solicitarAlteracaoReservaAction,
} from "@/modulos/agenda/acoes";
import { obterApresentacaoReserva } from "@/modulos/agenda/apresentacao-reserva";
import { obterHojeNoFuso } from "@/modulos/agenda/calendario";
import type {
  HorarioDisponivelDTO,
  ReservaDTO,
  TipoAlteracaoReserva,
} from "@/modulos/agenda/contratos";
import {
  BadgeEstadoReserva,
  configuracaoEstadoReserva,
} from "@/modulos/agenda/componentes/estado-reserva";
import { enviarAvaliacaoAction } from "@/modulos/avaliacoes/acoes";
import { obterAtalhoWhatsappAction } from "@/modulos/notificacoes/acoes";

type PainelReservaClienteProps = Readonly<{
  reservaInicial: ReservaDTO;
  turnstileSiteKey: string | null;
}>;

function ContagemRegressiva({
  expiraEm,
  aoExpirar,
}: Readonly<{ expiraEm: string; aoExpirar: () => void }>) {
  const [agora, setAgora] = useState(0);
  const expiracaoAvisada = useRef(false);

  useEffect(() => {
    const atualizar = () => setAgora(Date.now());
    const primeiro = window.setTimeout(atualizar, 0);
    const intervalo = window.setInterval(atualizar, 1_000);
    return () => {
      window.clearTimeout(primeiro);
      window.clearInterval(intervalo);
    };
  }, []);

  const restante = agora
    ? Math.max(0, new Date(expiraEm).getTime() - agora)
    : Number.POSITIVE_INFINITY;

  useEffect(() => {
    if (restante > 0 || expiracaoAvisada.current) return;
    expiracaoAvisada.current = true;
    aoExpirar();
  }, [aoExpirar, restante]);

  if (!agora) return <span>Calculando tempo restante…</span>;
  const minutos = Math.floor(restante / 60_000);
  const segundos = Math.floor((restante % 60_000) / 1_000);

  if (restante <= 0) {
    return <span className="text-destructive font-bold">Prazo expirado</span>;
  }

  return (
    <span>
      Você tem{" "}
      <strong>
        {minutos} min e {String(segundos).padStart(2, "0")} seg
      </strong>{" "}
      para realizar o Pix antes que o horário seja liberado.
    </span>
  );
}

type DialogoAlteracaoProps = Readonly<{
  reserva: ReservaDTO;
  tipo: TipoAlteracaoReserva;
  aoAtualizar: (reserva: ReservaDTO) => void;
}>;

function DialogoAlteracao({
  reserva,
  tipo,
  aoAtualizar,
}: DialogoAlteracaoProps) {
  const [aberto, setAberto] = useState(false);
  const [dataLocal, setDataLocal] = useState("");
  const [horarios, setHorarios] = useState<ResultadoAction<
    readonly HorarioDisponivelDTO[]
  > | null>(null);
  const [novoInicio, setNovoInicio] = useState<string | null>(null);
  const [erro, setErro] = useState<ErroActionDTO | null>(null);
  const [controleUltimaResposta] = useState(criarControleUltimaResposta);
  const [pendente, iniciarTransicao] = useTransition();
  const remarcacao = tipo === "REMARCACAO";
  const hoje = obterHojeNoFuso(reserva.profissional.fusoHorario, new Date());
  const ultimaDataConsultadaRef = useRef<string | null>(null);

  const consultarHorariosParaData = useCallback(
    (data: string) => {
      if (!data) return;
      setDataLocal(data);
      setNovoInicio(null);
      const aplicarSeAtual = controleUltimaResposta.iniciar();
      iniciarTransicao(async () => {
        const resultado = await calcularHorariosDisponiveisAction({
          perfilSlug: reserva.profissional.slug,
          servicoIds: reserva.servicos.map((servico) => servico.servicoId),
          tokenReserva: reserva.tokenPublico,
          dataLocal: data,
        });
        aplicarSeAtual(() => setHorarios(resultado));
      });
    },
    [controleUltimaResposta, reserva.profissional.slug, reserva.servicos, reserva.tokenPublico],
  );

  useEffect(() => {
    if (aberto && remarcacao) {
      const dataAlvo = dataLocal || hoje;
      if (!horarios && ultimaDataConsultadaRef.current !== dataAlvo) {
        ultimaDataConsultadaRef.current = dataAlvo;
        consultarHorariosParaData(dataAlvo);
      }
    }
  }, [
    aberto,
    remarcacao,
    dataLocal,
    hoje,
    horarios,
    consultarHorariosParaData,
  ]);

  function aoMudarAberto(novoAberto: boolean) {
    setAberto(novoAberto);
    if (!novoAberto) {
      ultimaDataConsultadaRef.current = null;
      setDataLocal("");
      setHorarios(null);
      setNovoInicio(null);
    }
  }

  function enviar(formData: FormData) {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await solicitarAlteracaoReservaAction({
        tokenReserva: reserva.tokenPublico,
        tipo,
        motivo: String(formData.get("motivo") ?? "").trim(),
        novoInicio: remarcacao ? novoInicio : null,
      });
      if (resultado.sucesso) {
        aoAtualizar(resultado.dados);
        aoMudarAberto(false);
        toast.success(
          remarcacao
            ? "Pedido de remarcação enviado. O profissional precisa aprovar o novo horário."
            : "Solicitação de cancelamento enviada!",
        );
      } else {
        setErro(resultado.erro);
      }
    });
  }

  return (
    <Dialog open={aberto} onOpenChange={aoMudarAberto}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <CalendarClockIcon aria-hidden="true" />
          {remarcacao
            ? "Solicitar remarcação de horário"
            : "Solicitar cancelamento"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {remarcacao
              ? "Escolher uma nova data ou horário"
              : "Cancelar este agendamento"}
          </DialogTitle>
          <DialogDescription>
            {remarcacao
              ? "Escolha uma nova data e informe o motivo. Seu horário atual é mantido até o profissional aprovar a mudança."
              : "Informe o motivo do cancelamento para avisarmos o profissional e liberarmos a vaga."}
          </DialogDescription>
        </DialogHeader>

        {remarcacao ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const data = String(formData.get("dataLocal") ?? "");
              if (data) {
                ultimaDataConsultadaRef.current = data;
                consultarHorariosParaData(data);
              }
            }}
            className="grid gap-3 rounded-lg border bg-muted/20 p-4"
          >
            <div className="grid gap-2">
              <Label htmlFor="data-remarcacao">
                Escolha a nova data desejada
              </Label>
              <Input
                id="data-remarcacao"
                name="dataLocal"
                type="date"
                required
                value={dataLocal || hoje}
                onChange={(e) => {
                  const novaData = e.target.value;
                  setDataLocal(novaData);
                  if (
                    /^\d{4}-\d{2}-\d{2}$/.test(novaData) &&
                    novaData !== ultimaDataConsultadaRef.current
                  ) {
                    ultimaDataConsultadaRef.current = novaData;
                    consultarHorariosParaData(novaData);
                  }
                }}
                min={hoje}
                className="h-10"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              variant="default"
              disabled={pendente}
            >
              {pendente ? (
                <LoaderCircleIcon
                  className="size-4 animate-spin mr-1.5"
                  aria-hidden="true"
                />
              ) : null}
              {pendente
                ? "Consultando…"
                : "Ver horários disponíveis nesta data"}
            </Button>
            {horarios?.sucesso ? (
              horarios.dados.length ? (
                <div className="mt-2">
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    Clique no novo horário que prefere:
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {horarios.dados.map((h) => (
                      <Button
                        key={h.inicio}
                        type="button"
                        size="sm"
                        variant={
                          novoInicio === h.inicio ? "default" : "outline"
                        }
                        aria-pressed={novoInicio === h.inicio}
                        onClick={() => setNovoInicio(h.inicio)}
                        className={novoInicio === h.inicio ? "font-bold" : ""}
                      >
                        {formatarHora(h.inicio, reserva.profissional.fusoHorario)}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-destructive mt-1">
                  Não há vagas disponíveis nesta data. Por favor, escolha outro
                  dia acima.
                </p>
              )
            ) : horarios ? (
              <p className="text-sm text-destructive">
                {horarios.erro.mensagem}
              </p>
            ) : null}
          </form>
        ) : null}

        <form action={enviar} className="grid gap-4 mt-2">
          <div className="grid gap-2">
            <Label htmlFor={`motivo-${tipo}`}>Motivo da solicitação</Label>
            <Textarea
              id={`motivo-${tipo}`}
              name="motivo"
              placeholder="Ex.: Tive um compromisso e preciso mudar o horário…"
              minLength={3}
              maxLength={500}
              required
              rows={3}
            />
          </div>
          {erro ? (
            <p
              role="alert"
              aria-live="polite"
              className="text-sm font-medium text-destructive"
            >
              {erro.mensagem}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="submit"
              disabled={pendente || (remarcacao && !novoInicio)}
            >
              {pendente ? (
                <LoaderCircleIcon
                  className="mr-2 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              {remarcacao
                ? "Enviar pedido de remarcação"
                : "Confirmar cancelamento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type DialogoAvaliacaoProps = Readonly<{
  reserva: ReservaDTO;
  turnstileSiteKey: string | null;
}>;

function DialogoAvaliacao({
  reserva,
  turnstileSiteKey,
}: DialogoAvaliacaoProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviada, setEnviada] = useState(false);
  const [pendente, iniciarTransicao] = useTransition();

  function enviar(formData: FormData) {
    const nota = Number(formData.get("nota"));
    if (nota < 1 || nota > 5) return;
    iniciarTransicao(async () => {
      const resultado = await enviarAvaliacaoAction({
        perfilSlug: reserva.profissional.slug,
        tokenReserva: reserva.tokenPublico,
        nomeAutor: String(formData.get("nomeAutor") ?? "").trim(),
        nota: nota as 1 | 2 | 3 | 4 | 5,
        comentario: String(formData.get("comentario") ?? "").trim(),
        tokenTurnstile: String(
          formData.get("cf-turnstile-response") ?? "ignorar-local",
        ),
      });
      if (resultado.sucesso) {
        setEnviada(true);
        setErro(null);
      } else {
        setErro(resultado.erro.mensagem);
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm">
          <StarIcon aria-hidden="true" />
          Avaliar atendimento
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Avaliar atendimento com {reserva.profissional.nomePublico}
          </DialogTitle>
          <DialogDescription>
            Sua opinião ajuda outros clientes a conhecerem a qualidade deste
            profissional.
          </DialogDescription>
        </DialogHeader>
        {enviada ? (
          <Alert>
            <CheckCircle2Icon
              className="size-4 text-success"
              aria-hidden="true"
            />
            <AlertTitle>Avaliação enviada com sucesso!</AlertTitle>
            <AlertDescription>
              Muito obrigado por compartilhar sua experiência. Ela já está
              visível no perfil do profissional.
            </AlertDescription>
          </Alert>
        ) : (
          <form action={enviar} className="grid gap-4 mt-2">
            <div className="grid gap-2">
              <Label htmlFor="nomeAutor">Como deseja ser identificado?</Label>
              <Input
                id="nomeAutor"
                name="nomeAutor"
                defaultValue={reserva.cliente.nome || ""}
                placeholder="Ex.: João M.…"
                autoComplete="name"
                minLength={2}
                maxLength={120}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="nota">Nota do atendimento</Label>
              <select
                id="nota"
                name="nota"
                required
                defaultValue="5"
                className="h-10 rounded-md border bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="5">5 estrelas - Excelente</option>
                <option value="4">4 estrelas - Muito bom</option>
                <option value="3">3 estrelas - Bom</option>
                <option value="2">2 estrelas - Regular</option>
                <option value="1">1 estrela - Ruim</option>
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="comentario">
                O que você achou do atendimento?
              </Label>
              <Textarea
                id="comentario"
                name="comentario"
                placeholder="Conte como foi sua experiência com o atendimento…"
                minLength={3}
                maxLength={1000}
                required
                rows={3}
              />
            </div>
            {turnstileSiteKey ? (
              <>
                <Script
                  src="https://challenges.cloudflare.com/turnstile/v0/api.js"
                  strategy="afterInteractive"
                />
                <div
                  className="cf-turnstile"
                  data-sitekey={turnstileSiteKey}
                  data-theme="auto"
                />
              </>
            ) : null}
            {erro ? (
              <p
                role="alert"
                aria-live="polite"
                className="text-sm font-medium text-destructive"
              >
                {erro}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="submit" disabled={pendente}>
                {pendente ? (
                  <LoaderCircleIcon
                    className="mr-2 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Publicar avaliação
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function PainelReservaCliente({
  reservaInicial,
  turnstileSiteKey,
}: PainelReservaClienteProps) {
  const [reserva, setReserva] = useState(reservaInicial);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const expiracaoConsultada = useRef<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const configuracao = configuracaoEstadoReserva[reserva.estado];
  const Icone = configuracao.Icone;
  const { comandos } = obterApresentacaoReserva({
    reserva,
    publico: "CLIENTE",
    agora: new Date(),
    somenteLeitura: false,
  });

  const atualizarReservaExpirada = useCallback(() => {
    const chaveExpiracao = `${reserva.tokenPublico}:${reserva.expiraEm ?? "sem-prazo"}`;
    if (expiracaoConsultada.current === chaveExpiracao) return;
    expiracaoConsultada.current = chaveExpiracao;

    iniciarTransicao(async () => {
      const resultado = await obterReservaPublicaAction({
        tokenReserva: reserva.tokenPublico,
      });
      if (resultado.sucesso) {
        setReserva(resultado.dados);
        setErroAcao(null);
      } else {
        expiracaoConsultada.current = null;
        setErroAcao(resultado.erro.mensagem);
      }
    });
  }, [reserva.expiraEm, reserva.tokenPublico]);

  function informarPagamento() {
    setErroAcao(null);
    iniciarTransicao(async () => {
      const resultado = await informarPagamentoAction({
        tokenReserva: reserva.tokenPublico,
      });
      if (resultado.sucesso) {
        setReserva(resultado.dados);
        toast.success(
          "Pix informado ao profissional. Aguarde a confirmação da reserva.",
        );
      } else {
        setErroAcao(resultado.erro.mensagem);
      }
    });
  }

  function abrirWhatsapp() {
    setErroAcao(null);
    const novaJanela = window.open("about:blank", "_blank");
    if (novaJanela) novaJanela.opener = null;

    iniciarTransicao(async () => {
      const resultado = await obterAtalhoWhatsappAction({
        origem: "CLIENTE",
        tokenReserva: reserva.tokenPublico,
        reservaId: null,
        destinatario: "PROFISSIONAL",
      });
      if (resultado.sucesso) {
        try {
          if (novaJanela && !novaJanela.closed) {
            novaJanela.location.href = resultado.dados.url;
          } else {
            window.location.assign(resultado.dados.url);
          }
        } catch {
          window.location.assign(resultado.dados.url);
        }
      } else {
        novaJanela?.close();
        setErroAcao(resultado.erro.mensagem);
      }
    });
  }

  async function copiarCobranca() {
    if (!reserva.instrucoesCobrancaExterna) return;
    try {
      await navigator.clipboard.writeText(reserva.instrucoesCobrancaExterna);
      setCopiado(true);
      toast.success("Dados do Pix copiados com sucesso!");
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      toast.error(
        "Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.",
      );
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
      <div className="grid gap-6">
        {/* STATUS DO AGENDAMENTO */}
        <section
          className={combinarClasses(
            "rounded-lg border border-l-2 bg-card p-5 sm:p-6",
            configuracao.borda,
          )}
        >
          <BadgeEstadoReserva estado={reserva.estado} />
          <div className="mt-5 flex items-start gap-4">
            <Icone className="mt-1 size-7 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                {configuracao.tituloCliente}
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {configuracao.descricaoCliente}
              </p>
              {reserva.expiraEm && reserva.estado === "AGUARDANDO_PAGAMENTO" ? (
                <div className="mt-4 rounded-lg bg-attention-muted border border-attention/30 p-3 text-xs text-attention">
                  <ContagemRegressiva
                    expiraEm={reserva.expiraEm}
                    aoExpirar={atualizarReservaExpirada}
                  />
                </div>
              ) : null}
              {reserva.estado === "AGUARDANDO_CONFIRMACAO" && reserva.pagamentoInformadoEm ? (
                <div className="mt-4 rounded-lg bg-attention-muted border border-attention/30 p-3.5 text-xs text-attention">
                  <p className="font-semibold text-foreground">
                    Pix informado ao profissional
                  </p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">
                    O Pix vai direto para a conta do profissional. Ele precisa verificar o recebimento no banco antes de confirmar seu horário.
                  </p>
                </div>
              ) : null}
              {reserva.estado === "AGUARDANDO_CONFIRMACAO" ? (
                <p className="mt-4 text-sm leading-6 text-muted-foreground">
                  Se a confirmação demorar, use “Conversar no WhatsApp” abaixo
                  para falar com o profissional.
                </p>
              ) : null}
              {reserva.estado === "RECUSADA" && reserva.valorAntecipadoCentavos > 0 ? (
                <p className="mt-4 text-sm leading-6 text-muted-foreground">
                  Se você já fez o Pix, fale diretamente com o profissional
                  para tratar a devolução. O pagamento vai para a conta dele;
                  o AgendaJá não faz o estorno desse Pix. Você pode acessar o{" "}
                  <Link
                    href={`/p/${reserva.profissional.slug}`}
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    perfil do profissional
                  </Link>
                  {" "}para entrar em contato.
                </p>
              ) : null}
            </div>
          </div>
          {/* INSTRUÇÕES DE PAGAMENTO (SE PENDENTE) */}
          {comandos.COPIAR_COBRANCA.visivel ? (
            <section
              className="mt-6 border-t pt-5"
              aria-labelledby="titulo-cobranca"
            >
              <div className="flex items-center gap-2">
                <h2
                  id="titulo-cobranca"
                  className="font-display text-lg font-bold"
                >
                  Pagamento direto ao profissional
                </h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Faça o Pix seguindo as instruções do profissional e depois
                clique em “Já fiz o Pix” para avisá-lo. Ele precisa verificar
                o recebimento no banco antes de confirmar a reserva.
              </p>

              <div className="mt-4 rounded-lg bg-muted/40 border p-4 text-sm leading-6 relative">
                <p className="whitespace-pre-wrap break-words text-sm">
                  {reserva.instrucoesCobrancaExterna}
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  type="button"
                  variant="outline"
                  onClick={copiarCobranca}
                  className="gap-2"
                >
                  {copiado ? (
                    <>
                      <ClipboardCheckIcon
                        className="size-4 text-success"
                        aria-hidden="true"
                      />
                      Instruções copiadas
                    </>
                  ) : (
                    <>
                      <ClipboardIcon className="size-4" aria-hidden="true" />
                      Copiar instruções
                    </>
                  )}
                </Button>

                {comandos.INFORMAR_PAGAMENTO.visivel ? (
                  <Button
                    type="button"
                    onClick={informarPagamento}
                    disabled={
                      pendente || comandos.INFORMAR_PAGAMENTO.desabilitado
                    }
                    title={comandos.INFORMAR_PAGAMENTO.motivo ?? undefined}
                    className="gap-2 font-semibold"
                  >
                    <CheckCircle2Icon className="size-4" aria-hidden="true" />
                    Já fiz o Pix
                  </Button>
                ) : null}
              </div>

              <span className="sr-only" role="status" aria-live="polite">
                {copiado ? "Instruções de pagamento copiadas." : ""}
              </span>

              {comandos.INFORMAR_PAGAMENTO.motivo ? (
                <p className="mt-3 text-xs text-muted-foreground" role="status">
                  {comandos.INFORMAR_PAGAMENTO.motivo}
                </p>
              ) : null}

              <p className="mt-3 text-xs text-muted-foreground">
                Após fazer o Pix no seu banco, clique em{" "}
                <strong>“Já fiz o Pix”</strong>. A agendaJá não consulta sua
                conta bancária; o profissional precisa conferir e aprovar a
                reserva.
              </p>
            </section>
          ) : null}
        </section>

        {/* AÇÕES DISPONÍVEIS */}
        <section className="px-1 py-2" aria-labelledby="titulo-acoes-reserva">
          <h2
            id="titulo-acoes-reserva"
            className="font-display text-lg font-bold"
          >
            Opções do agendamento
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Precisa falar com o profissional ou mudar de horário? Use as opções
            abaixo:
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {comandos.ABRIR_WHATSAPP.visivel ? (
              <Button
                type="button"
                variant="outline"
                disabled={pendente}
                onClick={abrirWhatsapp}
                className="gap-2"
              >
                <MessageCircleIcon className="size-4" aria-hidden="true" />
                Conversar no WhatsApp
              </Button>
            ) : null}

            {comandos.SOLICITAR_REMARCACAO.visivel ? (
              <DialogoAlteracao
                reserva={reserva}
                tipo="REMARCACAO"
                aoAtualizar={setReserva}
              />
            ) : null}

            {comandos.SOLICITAR_CANCELAMENTO.visivel ? (
              <DialogoAlteracao
                reserva={reserva}
                tipo="CANCELAMENTO"
                aoAtualizar={setReserva}
              />
            ) : null}

            {comandos.AVALIAR.visivel ? (
              <DialogoAvaliacao
                reserva={reserva}
                turnstileSiteKey={turnstileSiteKey}
              />
            ) : null}

            {comandos.NOVA_RESERVA.visivel ? (
              <Button asChild>
                <Link href={`/p/${reserva.profissional.slug}`}>
                  {reserva.estado === "CANCELADA"
                    ? "Agendar em outro horário"
                    : "Escolher outro dia ou horário"}
                </Link>
              </Button>
            ) : null}
          </div>

          {erroAcao ? (
            <div
              role="alert"
              aria-live="polite"
              className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
            >
              {erroAcao}
            </div>
          ) : null}
        </section>
      </div>

      {/* RESUMO LATERAL */}
      <aside
        className="rounded-lg border bg-card p-5 sm:p-6 lg:self-start"
        aria-labelledby="titulo-resumo-reserva"
      >
        <h2
          id="titulo-resumo-reserva"
          className="font-display text-lg font-bold"
        >
          Detalhes do atendimento
        </h2>

        <dl className="mt-5 grid gap-4 text-sm">
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">
              {reserva.membroEquipe ? "Estabelecimento" : "Profissional"}
            </dt>
            <dd className="mt-1 font-medium text-foreground">
              {reserva.profissional.nomePublico}
            </dd>
          </div>

          {reserva.membroEquipe ? <div><dt className="text-xs font-semibold text-muted-foreground">Quem vai atender</dt><dd className="mt-1 break-words font-medium">{reserva.membroEquipe.nome}</dd></div> : null}

          <div>
            <dt className="text-xs font-semibold text-muted-foreground">
              Data e horário
            </dt>
            <dd className="mt-1 font-medium text-foreground">
              {formatarDataHora(
                reserva.inicio,
                reserva.profissional.fusoHorario,
              )}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold text-muted-foreground">
              Serviços selecionados
            </dt>
            <dd className="mt-1 grid gap-1">
              {reserva.servicos.map((servico) => (
                <span
                  key={servico.servicoId}
                  className="font-medium text-foreground"
                >
                  {servico.nome}
                </span>
              ))}
            </dd>
          </div>

          <div className="border-t pt-4">
            <dt className="text-xs font-semibold text-muted-foreground">
              Valor total
            </dt>
            <dd className="mt-1 font-display text-xl font-bold text-foreground">
              {formatarDinheiro(reserva.precoTotalCentavos)}
            </dd>
          </div>

          {reserva.valorAntecipadoCentavos > 0 ? (
            <div>
              <dt className="text-xs font-semibold text-primary">
                {reserva.valorAntecipadoCentavos >= reserva.precoTotalCentavos
                  ? "Valor total antecipado (Pix)"
                  : "Sinal antecipado (Pix)"}
              </dt>
              <dd className="mt-1 font-semibold text-primary">
                {formatarDinheiro(reserva.valorAntecipadoCentavos)}
              </dd>
            </div>
          ) : null}

          {reserva.observacoes ? (
            <div>
              <dt className="text-xs font-semibold text-muted-foreground">
                Suas observações
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-muted-foreground">
                {reserva.observacoes}
              </dd>
            </div>
          ) : null}
        </dl>
      </aside>
    </div>
  );
}
