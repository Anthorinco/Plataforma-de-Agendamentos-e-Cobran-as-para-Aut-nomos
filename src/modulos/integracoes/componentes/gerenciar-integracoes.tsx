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
  AGUARDANDO_QR: "Aguardando leitura do QR",
  CONECTADA: "Conectado",
  ERRO: "Verificação necessária",
};

export function GerenciarIntegracoes({
  statusInicial,
}: GerenciarIntegracoesProps) {
  const [status, setStatus] = useState(statusInicial);
  const [aceitouRiscos, setAceitouRiscos] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [qrExpiraEm, setQrExpiraEm] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  // Polling automático enquanto o QR Code estiver visível na tela
  useEffect(() => {
    if (status.estado !== "AGUARDANDO_QR" && !qrCode) return;
    const intervalo = setInterval(async () => {
      const resultado = await verificarConexaoWhatsAppAction();
      if (resultado.sucesso && resultado.dados.estado === "CONECTADA") {
        setStatus(resultado.dados);
        setQrCode(null);
        setQrExpiraEm(null);
        toast.success("WhatsApp conectado com sucesso!");
      }
    }, 3000);
    return () => clearInterval(intervalo);
  }, [status.estado, qrCode]);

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
      });
      if (!resultado.sucesso) {
        setErro(resultado.erro.mensagem);
        toast.error(resultado.erro.mensagem);
        return;
      }
      setQrCode(resultado.dados.qrCodeDataUrl);
      setQrExpiraEm(resultado.dados.expiraEm);
      setStatus((atual) => ({
        ...atual,
        estado: resultado.dados.estado,
        botAtivo: false,
        riscoNumeroPessoalAceitoEm: new Date().toISOString(),
        erroCodigo: null,
      }));
      toast.success(
        "QR Code gerado! Aponte a câmera do WhatsApp para conectar.",
      );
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
        setQrExpiraEm(null);
        toast.success("WhatsApp conectado com sucesso!");
      } else if (resultado.dados.estado === "AGUARDANDO_QR") {
        toast.info("Aguardando leitura do QR Code pelo WhatsApp.");
      } else if (resultado.dados.estado === "DESCONECTADA") {
        toast.warning(
          "O WhatsApp está desconectado. Gere um novo QR Code para conectar.",
        );
      } else {
        const mensagemErro = resultado.dados.erroCodigo
          ? `Não foi possível confirmar a conexão (${resultado.dados.erroCodigo}). Por favor, gere um novo QR Code.`
          : "Não foi possível confirmar a conexão com o WhatsApp. Por favor, gere um novo QR Code.";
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
        botAtivo: false,
        numeroMascarado: null,
        ultimaVerificacaoEm: null,
        riscoNumeroPessoalAceitoEm: null,
        erroCodigo: null,
      });
      setQrCode(null);
      setQrExpiraEm(null);
      setAceitouRiscos(false);
      toast.success("WhatsApp desconectado com sucesso.");
    });
  }

  const podeConectar =
    aceitouRiscos &&
    (status.estado === "DESCONECTADA" ||
      status.estado === "AGUARDANDO_QR" ||
      status.estado === "ERRO");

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

          {qrCode ? (
            <div className="grid justify-items-center gap-3 rounded-lg border border-primary/30 bg-muted/20 p-5 text-center">
              <p className="font-medium">Escaneie o QR Code no WhatsApp</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                Abra o WhatsApp no celular, acesse Aparelhos conectados e
                escolha Conectar aparelho.
              </p>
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
                  ? new Date(qrExpiraEm).toLocaleTimeString("pt-BR")
                  : "breve"}
                .
              </p>
            </div>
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
                  ? new Date(status.ultimaVerificacaoEm).toLocaleString("pt-BR")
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
              A conexão precisa de verificação. Clique em &ldquo;Verificar
              conexão&rdquo; ou gere um novo QR Code.
            </p>
          ) : null}

          {erro ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {erro}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {status.estado !== "CONECTADA" ? (
              <Button
                variant={qrCode ? "outline" : "default"}
                disabled={!podeConectar || pendente}
                onClick={iniciarConexao}
              >
                {pendente ? (
                  <LoaderCircleIcon
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Gerar QR Code
              </Button>
            ) : null}
            {status.estado !== "DESCONECTADA" ? (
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
            {status.estado === "CONECTADA" || status.estado === "ERRO" ? (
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
                Desconectar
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
