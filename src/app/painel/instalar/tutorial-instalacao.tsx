"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AppleIcon,
  CheckCircle2Icon,
  DownloadIcon,
  MoreVerticalIcon,
  PlusSquareIcon,
  ShareIcon,
  SmartphoneIcon,
  SparklesIcon,
  ZapIcon,
  ShieldCheckIcon,
} from "lucide-react";

import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/componentes/ui/tabs";

type EventoInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function subscreverStandalone(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function verificarStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function obterPlataformaInicial(): "ios" | "android" {
  if (typeof navigator === "undefined") return "ios";
  const ua = navigator.userAgent.toLowerCase();
  if (/android/i.test(ua)) return "android";
  return "ios";
}

export function TutorialInstalacao() {
  const [plataformaPadrao] = useState<"ios" | "android">(obterPlataformaInicial);
  const [eventoInstalacao, setEventoInstalacao] = useState<EventoInstalacao | null>(null);
  const [instaladoManualmente, setInstaladoManualmente] = useState(false);
  const standalone = useSyncExternalStore(
    subscreverStandalone,
    verificarStandalone,
    () => false,
  );
  const jaInstalado = standalone || instaladoManualmente;

  useEffect(() => {
    // Captura evento de instalação direta no Android/Chrome
    const aoInstalar = (evento: Event) => {
      evento.preventDefault();
      setEventoInstalacao(evento as EventoInstalacao);
    };

    const aoConcluir = () => {
      setEventoInstalacao(null);
      setInstaladoManualmente(true);
    };

    window.addEventListener("beforeinstallprompt", aoInstalar);
    window.addEventListener("appinstalled", aoConcluir);

    return () => {
      window.removeEventListener("beforeinstallprompt", aoInstalar);
      window.removeEventListener("appinstalled", aoConcluir);
    };
  }, []);

  async function instalarDireto() {
    if (!eventoInstalacao) return;
    await eventoInstalacao.prompt();
    await eventoInstalacao.userChoice;
    setEventoInstalacao(null);
  }

  return (
    <div className="space-y-8">
      {jaInstalado ? (
        <Card className="border-emerald-500/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100">
          <CardContent className="flex items-center gap-3 pt-6">
            <CheckCircle2Icon className="size-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                Você já está usando o agendaJá instalado!
              </p>
              <p className="text-sm text-emerald-800/80 dark:text-emerald-300/80">
                O aplicativo está ativo na sua tela inicial com acesso rápido e tela cheia.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : eventoInstalacao ? (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-6">
            <div className="flex items-center gap-3">
              <SparklesIcon className="size-6 text-primary shrink-0" />
              <div>
                <p className="font-semibold text-foreground">
                  Seu navegador permite instalação direta com 1 clique!
                </p>
                <p className="text-sm text-muted-foreground">
                  Toque no botão ao lado para adicionar o agendaJá à sua tela inicial agora.
                </p>
              </div>
            </div>
            <Button onClick={instalarDireto} className="shrink-0 font-semibold gap-2 shadow-sm">
              <DownloadIcon className="size-4" aria-hidden="true" />
              Instalar Agora no Aparelho
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Tabs defaultValue={plataformaPadrao} className="w-full">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Escolha o sistema do seu celular</h2>
            <p className="text-sm text-muted-foreground">
              O passo a passo detalhado para o seu dispositivo:
            </p>
          </div>
          <TabsList className="grid w-full grid-cols-2 sm:w-auto h-11 p-1">
            <TabsTrigger value="ios" className="gap-2 text-sm font-medium">
              <AppleIcon className="size-4" />
              iPhone (iOS)
            </TabsTrigger>
            <TabsTrigger value="android" className="gap-2 text-sm font-medium">
              <SmartphoneIcon className="size-4" />
              Android
            </TabsTrigger>
          </TabsList>
        </div>

        {/* GUIA IPHONE / IOS */}
        <TabsContent value="ios" className="space-y-6 pt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-xl flex items-center gap-2">
                  <AppleIcon className="size-5 text-foreground" />
                  Como instalar no iPhone (Safari)
                </CardTitle>
                <Badge variant="secondary">iOS / iPadOS</Badge>
              </div>
              <CardDescription>
                A Apple não permite botões automáticos de instalação, mas você adiciona à tela inicial em menos de 10 segundos pelo Safari.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    1
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Abra no Safari</p>
                    <p className="text-sm text-muted-foreground">
                      No seu iPhone, certifique-se de estar acessando o site pelo navegador <strong>Safari</strong> (o navegador padrão do iPhone).
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    2
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground flex items-center gap-1.5">
                      Toque em Compartilhar
                      <ShareIcon className="size-4 text-primary" />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Toque no ícone de <strong>Compartilhar</strong> (o quadrado com uma seta apontando para cima) na barra inferior do Safari.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    3
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground flex items-center gap-1.5">
                      Adicionar à Tela de Início
                      <PlusSquareIcon className="size-4 text-primary" />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Role o menu de opções para baixo e toque em <strong>&quot;Adicionar à Tela de Início&quot;</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    4
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Confirme em &quot;Adicionar&quot;</p>
                    <p className="text-sm text-muted-foreground">
                      No canto superior direito da tela, toque em <strong>Adicionar</strong>. O ícone do agendaJá aparecerá na sua tela inicial!
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 text-sm text-sky-950 dark:text-sky-200">
                <p className="font-semibold flex items-center gap-1.5">
                  💡 Dica para quem usa Chrome no iPhone:
                </p>
                <p className="mt-1 text-xs sm:text-sm text-sky-900/90 dark:text-sky-300/90 leading-relaxed">
                  No Chrome para iOS, você também pode tocar no botão de compartilhar ao lado da barra de endereço e escolher &quot;Adicionar à tela de início&quot;. Porém, pelo <strong>Safari</strong> o aplicativo roda com melhor desempenho e suporte a tela cheia nativa.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* GUIA ANDROID */}
        <TabsContent value="android" className="space-y-6 pt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-xl flex items-center gap-2">
                  <SmartphoneIcon className="size-5 text-foreground" />
                  Como instalar no Android (Google Chrome / Samsung)
                </CardTitle>
                <Badge variant="secondary">Android</Badge>
              </div>
              <CardDescription>
                No Android o processo é praticamente instantâneo e pode ser feito pelo Google Chrome ou Samsung Internet.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    1
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Abra no Google Chrome</p>
                    <p className="text-sm text-muted-foreground">
                      Acesse sua conta ou seu perfil no navegador <strong>Google Chrome</strong> do seu celular Android.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    2
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground flex items-center gap-1.5">
                      Toque no Menu
                      <MoreVerticalIcon className="size-4 text-primary" />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Toque nos <strong>três pontinhos (⋮)</strong> no canto superior direito do navegador.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    3
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground flex items-center gap-1.5">
                      Instalar aplicativo
                      <DownloadIcon className="size-4 text-primary" />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Procure e toque na opção <strong>&quot;Instalar aplicativo&quot;</strong> ou <strong>&quot;Adicionar à tela inicial&quot;</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    4
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Confirme a Instalação</p>
                    <p className="text-sm text-muted-foreground">
                      Toque em <strong>&quot;Instalar&quot;</strong> no diálogo de confirmação. O ícone aparecerá direto na sua tela inicial e na lista de apps!
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-950 dark:text-emerald-200">
                <p className="font-semibold flex items-center gap-1.5">
                  💡 Notou o aviso automático?
                </p>
                <p className="mt-1 text-xs sm:text-sm text-emerald-900/90 dark:text-emerald-300/90 leading-relaxed">
                  Muitas vezes o próprio Chrome exibe uma barra flutuante na parte inferior da tela dizendo <em>&quot;Adicionar agendaJá à tela inicial&quot;</em>. Se ela aparecer para você, basta tocar nela para instalar em um único clique!
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* VANTAGENS DE INSTALAR */}
      <div className="space-y-4 pt-2">
        <h3 className="text-lg font-semibold tracking-tight">Por que instalar o aplicativo no celular?</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-card/60">
            <CardContent className="pt-6 space-y-2">
              <ZapIcon className="size-5 text-amber-500" />
              <p className="font-semibold text-foreground text-sm">Acesso em 1 Toque</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Abra sua agenda direto da tela de início, sem precisar digitar endereço nem procurar abas abertas.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card/60">
            <CardContent className="pt-6 space-y-2">
              <SmartphoneIcon className="size-5 text-emerald-500" />
              <p className="font-semibold text-foreground text-sm">Tela Cheia Imersiva</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Experiência de aplicativo nativo sem a barra do navegador ocupando espaço precioso da tela.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card/60">
            <CardContent className="pt-6 space-y-2">
              <ShieldCheckIcon className="size-5 text-primary" />
              <p className="font-semibold text-foreground text-sm">Sessão Segura e Contínua</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Permaneça conectado na sua conta de forma segura sem ser desconectado a todo momento.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card/60">
            <CardContent className="pt-6 space-y-2">
              <SparklesIcon className="size-5 text-violet-500" />
              <p className="font-semibold text-foreground text-sm">Super Leve</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Consome menos de 2 MB de armazenamento no seu celular e não pesa na memória do aparelho.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
