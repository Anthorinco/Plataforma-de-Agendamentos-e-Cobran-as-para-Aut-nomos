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
const rotulosAbas = [
  "01 · Serviços",
  "02 · Horário",
  "03 · Confirmação",
] as const;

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

  function selecionarEtapa(indice: number) {
    setEtapaAtiva(indice);
    setPausado(true);
  }

  return (
    <div
      className="grid gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start lg:gap-16"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
    >
      <div data-home-reveal className="min-w-0">
        <h2 className="max-w-lg text-balance font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Do primeiro interesse ao horário confirmado.
        </h2>
        <p className="mt-5 max-w-md leading-relaxed text-muted-foreground">
          Um caminho simples para o cliente e controle claro para quem atende.
          Vale para corte, barba, escova, manicure e os serviços do seu salão.
        </p>

        {/* Palco visual coreografado (celular e computador) */}
        <div
          data-home-palco
          className="home-palco-jornada relative mt-7 overflow-hidden rounded-xl border border-border bg-card shadow-popover"
        >
          {/* Barra superior da simulação */}
          <div className="flex items-center justify-between gap-2 border-b bg-muted/50 px-3.5 py-2.5 text-xs sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="flex shrink-0 gap-1.5">
                <span className="size-2 rounded-full bg-border" />
                <span className="size-2 rounded-full bg-border" />
                <span className="size-2 rounded-full bg-primary/60" />
              </span>
              <span className="truncate font-medium text-foreground">
                {etapaAtiva === 2
                  ? "agendaja.hubb7.com/painel"
                  : "agendaja.hubb7.com/p/studio-marina"}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <SparklesIcon className="size-3" aria-hidden="true" />
              Etapa 0{etapaAtiva + 1}
            </span>
          </div>

          {/* Corpo dinâmico com altura fixa mínima para evitar qualquer salto de layout */}
          <div
            id="jornada-painel-ativo"
            role="tabpanel"
            aria-labelledby={`jornada-tab-${etapaAtiva}`}
            className="relative flex min-h-[17.5rem] flex-col justify-center p-4 sm:min-h-[15.25rem] sm:p-5"
          >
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
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
                      >
                        <ScissorsIcon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-semibold text-foreground">
                          Corte e barba completa
                        </p>
                        <p className="text-xs text-muted-foreground">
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
                      <ClockIcon
                        className="size-3 text-primary"
                        aria-hidden="true"
                      />
                      50 min
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 font-medium text-foreground">
                      <LandmarkIcon
                        className="size-3 text-primary"
                        aria-hidden="true"
                      />
                      Sinal Pix: R$ 30,00
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 font-medium text-foreground">
                      <MapPinIcon
                        className="size-3 text-primary"
                        aria-hidden="true"
                      />
                      No salão
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border bg-background/70 px-3.5 py-2.5 text-xs text-muted-foreground">
                  <span>Design de sobrancelhas · 30 min</span>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    R$ 35,00
                  </span>
                </div>
              </div>
            ) : null}

            {etapaAtiva === 1 ? (
              <div key="cena-1" className="home-cena-jornada space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <CalendarIcon className="size-3.5" aria-hidden="true" />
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

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      Rafael Nunes · Terça às 15:00
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Corte e barba · Pedido enviado
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
                    Solicitado
                    <CheckIcon className="size-3" aria-hidden="true" />
                  </span>
                </div>
              </div>
            ) : null}

            {etapaAtiva === 2 ? (
              <div key="cena-2" className="home-cena-jornada space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-primary">
                    Sua conferência no painel
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success-muted px-2.5 py-0.5 text-[11px] font-semibold text-success">
                    <CheckCircle2Icon className="size-3" aria-hidden="true" />
                    Confirmada por você
                  </span>
                </div>

                <div className="rounded-lg border border-l-4 border-l-success bg-background p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-foreground">
                        Rafael Nunes · Terça às 15:00
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Sinal Pix de R$ 30,00 conferido no seu banco
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-success-muted px-2 py-1 text-[11px] font-semibold text-success">
                      Pix OK
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs">
                    <span className="text-muted-foreground">
                      Horário bloqueado para outros pedidos
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      <CheckIcon className="size-3.5" aria-hidden="true" />
                      Na agenda
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Barra inferior acessível de seleção rápida */}
          <div
            role="tablist"
            aria-label="Etapas da jornada"
            className="grid grid-cols-3 border-t bg-muted/30 text-center text-[11px] font-medium"
          >
            {rotulosAbas.map((rotulo, indice) => {
              const ativo = etapaAtiva === indice;
              return (
                <button
                  key={rotulo}
                  id={`jornada-tab-${indice}`}
                  type="button"
                  role="tab"
                  aria-selected={ativo}
                  aria-controls="jornada-painel-ativo"
                  onClick={() => selecionarEtapa(indice)}
                  onFocus={() => setPausado(true)}
                  className={
                    ativo
                      ? "min-w-0 cursor-pointer border-t-2 border-t-primary bg-card px-1 py-2.5 leading-tight font-semibold text-primary transition-colors"
                      : "min-w-0 cursor-pointer border-t-2 border-t-transparent px-1 py-2.5 leading-tight text-muted-foreground transition-colors hover:text-foreground"
                  }
                >
                  {rotulo}
                </button>
              );
            })}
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
              className="home-etapa-item group relative transition-colors"
            >
              {/* Trilho lateral animado */}
              <span
                aria-hidden="true"
                className="home-etapa-trilho pointer-events-none absolute inset-y-2 left-0 w-1 overflow-hidden rounded-full bg-border/70"
              >
                <span
                  className={
                    ativa
                      ? "home-etapa-preenchimento block h-full w-full bg-primary"
                      : "block h-full w-full scale-y-0 bg-primary transition-transform duration-300"
                  }
                />
              </span>

              <button
                type="button"
                aria-pressed={ativa}
                onClick={() => selecionarEtapa(indice)}
                onMouseEnter={() => setEtapaAtiva(indice)}
                onFocus={() => {
                  setEtapaAtiva(indice);
                  setPausado(true);
                }}
                className="grid w-full cursor-pointer grid-cols-[2.75rem_1fr] gap-4 py-6 pl-3 pr-2 text-left sm:px-4"
              >
                <span
                  aria-hidden="true"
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
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
