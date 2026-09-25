"use client";

import {
  AlertTriangleIcon,
  LoaderCircleIcon,
  MessageSquareIcon,
  RefreshCwIcon,
  UnplugIcon,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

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
import { Label } from "@/componentes/ui/label";
import { Input } from "@/componentes/ui/input";
import { Switch } from "@/componentes/ui/switch";
import {
  alterarBotWhatsAppAction,
  desconectarWhatsAppAction,
  iniciarConexaoWhatsAppAction,
  verificarConexaoWhatsAppAction,
  type StatusWhatsAppDTO,
} from "@/modulos/integracoes/whatsapp/acoes";

type GerenciarIntegracoesProps = Readonly<{
  statusInicial: StatusWhatsAppDTO;
}>;

const rotulosEstado: Readonly<Record<StatusWhatsAppDTO["estado"], string>> = {
  DESCONECTADA: "Desconectado",
  AGUARDANDO_QR: "Aguardando pareamento",
  CONECTADA: "Conectado",
  ERRO: "Verificação necessária",
};

export function GerenciarIntegracoes({
  statusInicial,
}: GerenciarIntegracoesProps) {
  const [status, setStatus] = useState(statusInicial);
  const [aceitouRiscos, setAceitouRiscos] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [codigoPareamento, setCodigoPareamento] = useState<string | null>(null);
  const [metodo, setMetodo] = useState<"QR" | "CODIGO">("QR");
  const [numero, setNumero] = useState("");
  const [qrExpiraEm, setQrExpiraEm] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  // Verifica a conexão enquanto há uma tentativa de pareamento em andamento.
  useEffect(() => {
    if (status.estado !== "AGUARDANDO_QR") return;
    const intervalo = setInterval(async () => {
      const resultado = await verificarConexaoWhatsAppAction();
      if (resultado.sucesso && resultado.dados.estado === "CONECTADA") {
        setStatus(resultado.dados);
        setQrCode(null);
        setCodigoPareamento(null);
        setQrExpiraEm(null);
        toast.success("WhatsApp conectado com sucesso!");
      }
    }, 3000);
    return () => clearInterval(intervalo);
  }, [status.estado]);

  function executar(tarefa: () => Promise<void>) {
    setErro(null);
    iniciarTransicao(() => {
      void tarefa().catch(() => {
        const mensagemFalha =
          "Não foi possível concluir a operação. Tente novamente.";
        setErro(mensagemFalha);
        toast.error(mensagemFalha);
      });
    });
  }

  function iniciarConexao() {
    executar(async () => {
      const resultado = await iniciarConexaoWhatsAppAction({
        aceitouRiscosNumeroPessoal: aceitouRiscos,
        metodo,
        ...(metodo === "CODIGO" ? { numero } : {}),
      });
      if (!resultado.sucesso) {
        setErro(resultado.erro.mensagem);
        toast.error(resultado.erro.mensagem);
        return;
      }
      setQrCode(resultado.dados.qrCodeDataUrl ?? null);
      setCodigoPareamento(resultado.dados.codigo ?? null);
      setQrExpiraEm(resultado.dados.expiraEm);
      setStatus((atual) => ({
        ...atual,
        estado: resultado.dados.estado,
        temIntegracao: true,
        botAtivo: false,
        riscoNumeroPessoalAceitoEm: new Date().toISOString(),
        erroCodigo: null,
      }));
      toast.success(metodo === "QR" ? "QR Code gerado." : "Código de pareamento gerado.");
    });
  }

  function verificarConexao() {
    executar(async () => {
      const resultado = await verificarConexaoWhatsAppAction();
      if (!resultado.sucesso) {
        setErro(resultado.erro.mensagem);
        toast.error(resultado.erro.mensagem);
        return;
      }
      setStatus(resultado.dados);
      if (resultado.dados.estado === "CONECTADA") {
        setQrCode(null);
        setCodigoPareamento(null);
        setQrExpiraEm(null);
        toast.success("WhatsApp conectado com sucesso!");
      } else if (resultado.dados.estado === "AGUARDANDO_QR") {
        toast.info("Aguardando confirmação no WhatsApp.");
      } else if (resultado.dados.estado === "DESCONECTADA") {
        toast.warning(
          "O WhatsApp está desconectado. Encerre a tentativa para gerar outra conexão.",
        );
      } else {
        const mensagemErro = resultado.dados.erroCodigo
          ? `Não foi possível confirmar a conexão (${resultado.dados.erroCodigo}). Encerre a tentativa e tente novamente.`
          : "Não foi possível confirmar a conexão com o WhatsApp. Encerre a tentativa e tente novamente.";
        setErro(mensagemErro);
        toast.error(mensagemErro);
      }
    });
  }

  function alterarBot(ativo: boolean) {
    executar(async () => {
      const resultado = await alterarBotWhatsAppAction({ ativo });
      if (!resultado.sucesso) {
        setErro(resultado.erro.mensagem);
        toast.error(resultado.erro.mensagem);
        return;
      }
      setStatus(resultado.dados);
      if (resultado.dados.botAtivo) {
        toast.success("Bot de atendimento ativado no WhatsApp!");
      } else {
        toast.info("Bot de atendimento pausado.");
      }
    });
  }

  function desconectar() {
    executar(async () => {
      const resultado = await desconectarWhatsAppAction();
      if (!resultado.sucesso) {
        setErro(resultado.erro.mensagem);
        toast.error(resultado.erro.mensagem);
        return;
      }
      setStatus({
        estado: "DESCONECTADA",
        temIntegracao: false,
        botAtivo: false,
        numeroMascarado: null,
        ultimaVerificacaoEm: null,
        riscoNumeroPessoalAceitoEm: null,
        erroCodigo: null,
      });
      setQrCode(null);
      setCodigoPareamento(null);
      setQrExpiraEm(null);
      setAceitouRiscos(false);
      toast.success(status.estado === "CONECTADA" ? "WhatsApp desconectado." : "Tentativa encerrada.");
    });
  }

  const podeConectar = aceitouRiscos && !status.temIntegracao;

  return (
    <div className="grid gap-6">
      <Alert variant="warning">
        <AlertTriangleIcon aria-hidden="true" />
        <AlertTitle>Leia antes de conectar um número</AlertTitle>
        <AlertDescription className="space-y-2 text-sm leading-relaxed">
          <p>
            Ao conectar seu WhatsApp, o AgendaJá funcionará como um aparelho
            conectado (como no WhatsApp Web) para atender seus clientes e
            agendar horários de forma automática.
          </p>
          <p>
            <strong>Aviso de segurança e risco de bloqueio:</strong> Como a conexão
            utiliza a tecnologia de aparelho conectado (WhatsApp Web), existe um
            risco residual de bloqueio ou perda do número por parte da Meta. Para rotinas
            normais de atendimento (como <strong>menos de 100 clientes no mês</strong>),
            esse risco é considerado <strong>estatisticamente muito baixo</strong>, pois o
            sistema não realiza disparos promocionais em massa e envia apenas mensagens transacionais
            solicitadas pelos próprios clientes (confirmações e lembretes).
          </p>
          <p>
            Ainda assim, para garantir total privacidade das suas conversas
            particulares e segurança da sua linha,{" "}
            <strong>recomendamos fortemente um número exclusivo de trabalho</strong> (evitando
            chips novos recém-comprados sem histórico de uso). Você
            tem total liberdade para escolher qual número deseja conectar.
          </p>
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader className="flex-col sm:flex-row items-start justify-between gap-4">
          <div className="grid min-w-0 gap-1">
            <div className="flex items-center gap-2">
              <MessageSquareIcon
                className="size-5 shrink-0 text-success"
                aria-hidden="true"
              />
              <CardTitle className="text-xl">
                Atendimento via WhatsApp
              </CardTitle>
            </div>
            <CardDescription>
              Conecte seu WhatsApp para responder clientes e agendar horários
              automaticamente. As confirmações continuam sob seu controle no
              painel.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className={`shrink-0 ${
              status.estado === "CONECTADA"
                ? "bg-success-muted text-success border-success/30"
                : status.estado === "DESCONECTADA"
                  ? "bg-muted/60 text-muted-foreground border-border"
                  : "bg-attention-muted text-attention border-attention/30"
            }`}
          >
            {rotulosEstado[status.estado]}
          </Badge>
        </CardHeader>

        <CardContent className="grid gap-5">
          {status.estado !== "CONECTADA" ? (
            <label className="flex items-start gap-3 rounded-lg border p-4 text-sm">
              <input
                className="mt-0.5 size-4 rounded border-input outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                type="checkbox"
                checked={aceitouRiscos}
                onChange={(evento) => setAceitouRiscos(evento.target.checked)}
              />
              <span>
                <strong>Li e entendi.</strong> Estou ciente de que existe risco de bloqueio
                do número (baixo para rotinas normais de até 100 clientes/mês com mensagens solicitadas)
                e da recomendação de usar um <strong>número exclusivo de trabalho</strong>.
              </span>
            </label>
          ) : null}

          {status.estado !== "CONECTADA" && (!status.temIntegracao || qrCode || codigoPareamento) ? (
            <fieldset className="grid gap-4 rounded-lg border p-4">
              <legend className="px-1 text-sm font-medium">Como deseja conectar?</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm focus-within:ring-2 focus-within:ring-ring">
                  <input
                    type="radio"
                    name="metodo-conexao-whatsapp"
                    value="QR"
                    checked={metodo === "QR"}
                    onChange={() => setMetodo("QR")}
                    disabled={status.temIntegracao || pendente}
                    className="mt-0.5"
                  />
                  <span><strong className="block">QR Code</strong>Use um computador ou outro aparelho para mostrar o QR ao celular com WhatsApp.</span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm focus-within:ring-2 focus-within:ring-ring">
                  <input
                    type="radio"
                    name="metodo-conexao-whatsapp"
                    value="CODIGO"
                    checked={metodo === "CODIGO"}
                    onChange={() => setMetodo("CODIGO")}
                    disabled={status.temIntegracao || pendente}
                    className="mt-0.5"
                  />
                  <span><strong className="block">Código de pareamento</strong>Conecte usando apenas o celular onde está seu WhatsApp.</span>
                </label>
              </div>
              {metodo === "CODIGO" && !status.temIntegracao ? (
                <div className="grid gap-1.5 sm:max-w-xs">
                  <Label htmlFor="numero-pareamento">Número do WhatsApp com DDD</Label>
                  <Input
                    id="numero-pareamento"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="(82) 99999-9999"
                    value={numero}
                    onChange={(evento) => setNumero(evento.target.value)}
                    disabled={pendente}
                    aria-describedby="ajuda-numero-pareamento"
                  />
                  <p id="ajuda-numero-pareamento" className="text-xs text-muted-foreground">
                    Informe o número que já usa no WhatsApp. O código do Brasil (55) é adicionado automaticamente.
                  </p>
                </div>
              ) : null}
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                {metodo === "QR" ? (
                  <>
                    <li>Abra o agendaJá em um computador ou outro aparelho e gere o QR Code.</li>
                    <li>No celular principal, abra WhatsApp → Dispositivos conectados → Conectar dispositivo.</li>
                    <li>Aponte a câmera do WhatsApp para o QR Code exibido no agendaJá.</li>
                  </>
                ) : (
                  <>
                    <li>Informe o número do WhatsApp e gere o código nesta tela.</li>
                    <li>No mesmo celular, abra WhatsApp → Dispositivos conectados → Conectar dispositivo → Conectar com número de telefone.</li>
                    <li>Volte ao agendaJá, memorize ou copie o código, e digite-o no WhatsApp.</li>
                  </>
                )}
              </ol>
            </fieldset>
          ) : null}

          {qrCode ? (
            <div className="grid justify-items-center gap-3 rounded-lg border border-primary/30 bg-muted/20 p-5 text-center">
              <p className="font-medium">Escaneie o QR Code no WhatsApp</p>
              <p className="max-w-sm text-sm text-muted-foreground">Leia o código com o celular principal. A confirmação pode levar alguns segundos.</p>
              <Image
                src={qrCode}
                alt="QR Code para conectar o WhatsApp"
                width={240}
                height={240}
                className="h-auto max-w-full rounded-md bg-white p-2"
                unoptimized
              />
              <p className="text-xs text-muted-foreground">
                Este código expira em{" "}
                {qrExpiraEm
                  ? new Date(qrExpiraEm).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                      hourCycle: "h23",
                    })
                  : "breve"}
                .
              </p>
            </div>
          ) : null}

          {codigoPareamento ? (
            <div className="grid justify-items-center gap-3 rounded-lg border border-primary/30 bg-muted/20 p-5 text-center">
              <p className="font-medium">Digite este código no WhatsApp</p>
              <p className="select-all font-mono text-2xl font-semibold tracking-widest" aria-label={`Código de pareamento ${codigoPareamento.split("").join(" ")}`}>
                {codigoPareamento}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void navigator.clipboard.writeText(codigoPareamento).then(
                  () => toast.success("Código copiado."),
                  () => toast.error("Não foi possível copiar. Anote o código exibido."),
                )}
              >
                Copiar código
              </Button>
              <p className="max-w-md text-sm text-muted-foreground">
                Vá a Dispositivos conectados → Conectar dispositivo → Conectar com número de telefone e informe o código acima.
              </p>
              <p className="text-xs text-muted-foreground">Se o código vencer, encerre a tentativa e gere outro.</p>
            </div>
          ) : null}

          {status.temIntegracao && status.estado !== "CONECTADA" && !qrCode && !codigoPareamento ? (
            <p className="text-sm text-muted-foreground">
              Há uma tentativa registrada. Se o código não está mais visível, encerre a tentativa para gerar outro.
            </p>
          ) : null}

          <dl className="grid gap-3 rounded-lg border bg-muted/20 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Número conectado</dt>
              <dd className="font-medium">
                {status.numeroMascarado ?? "Não identificado"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Última verificação</dt>
              <dd className="font-medium">
                {status.ultimaVerificacaoEm
                  ? new Date(status.ultimaVerificacaoEm).toLocaleString(
                      "pt-BR",
                      { hour12: false, hourCycle: "h23" },
                    )
                  : "Ainda não verificado"}
              </dd>
            </div>
          </dl>

          {status.estado === "CONECTADA" ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
              <div>
                <p className="font-medium">Bot de atendimento</p>
                <p className="text-sm text-muted-foreground">
                  O assistente responde automaticamente os clientes que
                  iniciarem a conversa pelo link do seu perfil.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="bot-whatsapp">
                  {status.botAtivo ? "Ativo" : "Pausado"}
                </Label>
                <Switch
                  id="bot-whatsapp"
                  checked={status.botAtivo}
                  disabled={pendente}
                  onCheckedChange={alterarBot}
                />
              </div>
            </div>
          ) : null}

          {status.estado === "ERRO" && !erro ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              A conexão precisa de verificação. Clique em &ldquo;Verificar conexão&rdquo; ou encerre a tentativa para recomeçar.
            </p>
          ) : null}

          {erro ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {erro}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {status.estado !== "CONECTADA" && !status.temIntegracao ? (
              <Button
                disabled={!podeConectar || pendente || (metodo === "CODIGO" && !numero.trim())}
                onClick={iniciarConexao}
              >
                {pendente ? (
                  <LoaderCircleIcon
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                {metodo === "QR" ? "Gerar QR Code" : "Gerar código"}
              </Button>
            ) : null}
            {status.temIntegracao ? (
              <Button
                variant={qrCode ? "default" : "outline"}
                disabled={pendente}
                onClick={verificarConexao}
              >
                <RefreshCwIcon
                  className={pendente ? "animate-spin" : ""}
                  aria-hidden="true"
                />
                {pendente ? "Verificando..." : "Verificar conexão"}
              </Button>
            ) : null}
            {status.temIntegracao ? (
              <Button
                variant="ghost"
                className="text-destructive"
                disabled={pendente}
                onClick={desconectar}
              >
                {pendente ? (
                  <LoaderCircleIcon
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <UnplugIcon aria-hidden="true" />
                )}
                {status.estado === "CONECTADA" ? "Desconectar" : "Encerrar tentativa"}
              </Button>
            ) : null}
          </div>

          {status.erroCodigo ? (
            <p className="text-xs text-muted-foreground">
              Código para o suporte: {status.erroCodigo}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
