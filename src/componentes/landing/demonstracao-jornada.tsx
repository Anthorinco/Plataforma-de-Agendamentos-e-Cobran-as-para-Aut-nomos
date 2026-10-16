"use client";

import {
  CalendarIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  LandmarkIcon,
  MapPinIcon,
  ScissorsIcon,
  SparklesIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

type EtapaJornada = Readonly<{
  titulo: string;
  descricao: string;
}>;

type DemonstracaoJornadaProps = Readonly<{
  etapas: readonly EtapaJornada[];
}>;

const horariosDemonstracao = ["14:00", "15:00", "16:30", "18:00"] as const;

export function DemonstracaoJornada({ etapas }: DemonstracaoJornadaProps) {
  const [etapaAtiva, setEtapaAtiva] = useState(0);
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    if (pausado) return;
    const preferencia = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preferencia.matches) return;

    const timer = window.setInterval(() => {
      setEtapaAtiva((atual) => (atual + 1) % etapas.length);
    }, 4200);

    return () => window.clearInterval(timer);
  }, [etapas.length, pausado]);

  return (
    <div
      className="grid gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start lg:gap-16"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
    >
      <div data-home-reveal className="min-w-0">
        <h2 className="max-w-lg text-balance font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
          Do primeiro interesse ao horário confirmado.
        </h2>
        <p className="mt-5 max-w-md leading-relaxed text-muted-foreground">
          Um caminho simples para o cliente e controle claro para quem atende.
          Vale para corte, barba, escova, manicure e os serviços do seu salão.
        </p>

        {/* Palco visual coreografado (celular e computador) */}
        <div
          aria-hidden="true"
          data-home-palco
          className="home-palco-jornada mt-7 overflow-hidden rounded-xl border border-border bg-card shadow-popover"
        >
          {/* Barra superior da simulação */}
          <div className="flex items-center justify-between gap-2 border-b bg-muted/50 px-3.5 py-2.5 text-xs sm:px-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex gap-1.5">
                <span className="size-2 rounded-full bg-border" />
                <span className="size-2 rounded-full bg-border" />
                <span className="size-2 rounded-full bg-primary/60" />
              </span>
              <span className="truncate font-medium text-foreground">
                agendaja.hubb7.com/p/studio-marina
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <SparklesIcon className="size-3" />
              Etapa 0{etapaAtiva + 1}
            </span>
          </div>

          {/* Corpo dinâmico que alterna suavemente entre as 3 cenas */}
          <div className="relative p-4 sm:p-5">
            {etapaAtiva === 0 ? (
              <div key="cena-0" className="home-cena-jornada space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-tight text-primary">
                    Catálogo público de serviços
                  </span>
                  <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                    Regras visíveis
                  </span>
                </div>

                <div className="rounded-lg border border-primary/35 bg-primary/5 p-3.5 transition-all">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                        <ScissorsIcon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-semibold text-foreground">
                          Corte e barba completa
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          Acabamento na navalha + toalha quente
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-display text-sm font-semibold tabular-nums text-foreground">
                      R$ 60,00
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 font-medium text-foreground">
                      <ClockIcon className="size-3 text-primary" />
                      50 min
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 font-medium text-foreground">
                      <LandmarkIcon className="size-3 text-primary" />
                      Sinal Pix: R$ 30,00
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 font-medium text-foreground">
                      <MapPinIcon className="size-3 text-primary" />
                      No salão
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border bg-background/70 px-3.5 py-2.5 text-xs text-muted-foreground">
                  <span>Design de sobrancelhas · 30 min</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    R$ 35,00
                  </span>
                </div>
              </div>
            ) : null}

            {etapaAtiva === 1 ? (
              <div key="cena-1" className="home-cena-jornada space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <CalendarIcon className="size-3.5" />
                    Terça-feira · Horários livres
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Fuso local do perfil
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {horariosDemonstracao.map((horario) => {
                    const selecionado = horario === "15:00";
                    return (
                      <div
                        key={horario}
                        className={
                          selecionado
                            ? "home-chip-selecionado flex flex-col items-center justify-center rounded-lg border border-primary bg-primary py-2 text-xs font-semibold tabular-nums text-primary-foreground shadow-sm"
                            : "flex flex-col items-center justify-center rounded-lg border bg-background py-2 text-xs font-medium tabular-nums text-foreground"
                        }
                      >
                        <span>{horario}</span>
                        <span className="text-[10px] opacity-80">
                          {selecionado ? "Escolhido" : "Livre"}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      Rafael Nunes · Terça às 15:00
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      Corte e barba completa · Pedido enviado
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
                    Solicitado
                    <CheckIcon className="size-3" />
                  </span>
                </div>
              </div>
            ) : null}

            {etapaAtiva === 2 ? (
              <div key="cena-2" className="home-cena-jornada space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-primary">
                    Sua conferência no painel
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success-muted px-2.5 py-0.5 text-[11px] font-semibold text-success">
                    <CheckCircle2Icon className="size-3" />
                    Confirmada por você
                  </span>
                </div>

                <div className="rounded-lg border-l-4 border-l-success border bg-background p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-foreground">
                        Rafael Nunes · Hoje às 15:00
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        Sinal Pix de R$ 30,00 conferido no seu banco
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-success-muted px-2 py-1 text-[11px] font-semibold text-success">
                      Pix OK
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5 text-xs">
                    <span className="text-muted-foreground">
                      Horário bloqueado para outros pedidos
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      <CheckIcon className="size-3.5" />
                      Na agenda
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Barra inferior de seleção rápida (toque no celular / clique no PC) */}
          <div className="grid grid-cols-3 border-t bg-muted/30 text-center text-[11px] font-medium">
            {["01 · Serviços", "02 · Horário", "03 · Confirmação"].map(
              (rotulo, indice) => {
                const ativo = etapaAtiva === indice;
                return (
                  <div
                    key={rotulo}
                    onClick={() => {
                      setEtapaAtiva(indice);
                      setPausado(true);
                    }}
                    className={
                      ativo
                        ? "cursor-pointer border-t-2 border-t-primary bg-card py-2 font-semibold text-primary transition-colors"
                        : "cursor-pointer border-t-2 border-t-transparent py-2 text-muted-foreground transition-colors hover:text-foreground"
                    }
                  >
                    {rotulo}
                  </div>
                );
              },
            )}
          </div>
        </div>
      </div>

      <ol className="home-sequencia divide-y border-y">
        {etapas.map((etapa, indice) => {
          const ativa = etapaAtiva === indice;
          return (
            <li
              key={etapa.titulo}
              data-home-reveal="linha"
              data-etapa-ativa={ativa ? "true" : "false"}
              onClick={() => {
                setEtapaAtiva(indice);
                setPausado(true);
              }}
              onMouseEnter={() => setEtapaAtiva(indice)}
              className="home-etapa-item group relative grid cursor-pointer grid-cols-[2.75rem_1fr] gap-4 py-6 pl-3 pr-2 transition-colors sm:px-4"
            >
              {/* Trilho lateral animado */}
              <span
                aria-hidden="true"
                className="home-etapa-trilho absolute inset-y-2 left-0 w-1 rounded-full bg-border/70 overflow-hidden"
              >
                <span
                  className={
                    ativa
                      ? "home-etapa-preenchimento block h-full w-full bg-primary"
                      : "block h-full w-full scale-y-0 bg-primary transition-transform duration-300"
                  }
                />
              </span>

              <span
                className={
                  ativa
                    ? "inline-flex size-8 items-center justify-center rounded-lg bg-primary font-display text-sm font-semibold tabular-nums text-primary-foreground shadow-sm transition-all duration-300"
                    : "inline-flex size-8 items-center justify-center rounded-lg border bg-muted/60 font-display text-sm font-semibold tabular-nums text-primary transition-all duration-300 group-hover:border-primary/40"
                }
              >
                0{indice + 1}
              </span>
              <div>
                <h3 className="font-display text-xl font-semibold tracking-tight transition-colors group-hover:text-primary">
                  {etapa.titulo}
                </h3>
                <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">
                  {etapa.descricao}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
