"use client";

import {
  CalendarCheck2Icon,
  Clock3Icon,
  LandmarkIcon,
  SparklesIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

type CenaHeroVivaProps = Readonly<{
  children: ReactNode;
}>;

const fasesControle = [
  {
    id: "pedido",
    etiqueta: "1 · Pedido recebido",
    titulo: "Rafael Nunes · Corte e barba",
    detalhe: "Hoje, 15:00 · Aguardando você",
    icone: Clock3Icon,
    tom: "atencao" as const,
  },
  {
    id: "pix",
    etiqueta: "2 · Sinal via Pix",
    titulo: "R$ 30,00 direto na sua conta",
    detalhe: "Conferido no seu próprio banco",
    icone: LandmarkIcon,
    tom: "primario" as const,
  },
  {
    id: "confirmada",
    etiqueta: "3 · Sua decisão",
    titulo: "Reserva confirmada na agenda",
    detalhe: "Horário das 15:00 reservado",
    icone: CalendarCheck2Icon,
    tom: "sucesso" as const,
  },
] as const;

export function CenaHeroViva({ children }: CenaHeroVivaProps) {
  const [indiceAtivo, setIndiceAtivo] = useState(0);

  useEffect(() => {
    const preferencia = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preferencia.matches) return;

    const intervalo = window.setInterval(() => {
      setIndiceAtivo((atual) => (atual + 1) % fasesControle.length);
    }, 3400);

    return () => window.clearInterval(intervalo);
  }, []);

  const faseAtual = fasesControle[indiceAtivo] ?? fasesControle[0];
  const IconeAtual = faseAtual.icone;

  return (
    <div
      data-home-palco
      className="home-cena home-palco-hero relative aspect-[3/2] overflow-hidden bg-muted lg:aspect-square"
    >
      <div className="home-cena-camada-foto absolute inset-0">
        {children}
      </div>

      {/* Vinheta editorial e iluminação reativa ao cursor/toque */}
      <div
        aria-hidden="true"
        className="home-cena-atmosfera pointer-events-none absolute inset-0"
      />

      {/* Camada HUD de motion ao vivo (decorativa; o alt principal permanece na imagem editorial) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4 lg:p-5"
      >
        {/* Pílula superior: ritmo em tempo real */}
        <div className="home-flutuante-topo flex items-center justify-between gap-2 self-start rounded-full border border-border/80 bg-card/90 px-3 py-1.5 text-[11px] font-medium text-card-foreground shadow-popover backdrop-blur-md sm:text-xs">
          <span className="relative flex size-2 shrink-0">
            <span className="home-pulso-anel absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          <span className="truncate font-semibold">Agenda ao vivo</span>
          <span className="hidden text-muted-foreground sm:inline">·</span>
          <span className="hidden truncate text-muted-foreground sm:inline">
            Sem confirmação automática
          </span>
        </div>

        {/* Cartão inferior coreografado: mostra o ciclo Pedido -> Pix -> Confirmação */}
        <div className="home-flutuante-base pointer-events-auto ml-auto w-full max-w-[21.5rem] sm:max-w-[23rem]">
          <div
            onClick={() =>
              setIndiceAtivo((atual) => (atual + 1) % fasesControle.length)
            }
            className="home-cartao-vivo group relative overflow-hidden rounded-xl border border-border/85 bg-card/92 p-3 text-card-foreground shadow-popover backdrop-blur-md transition-transform sm:p-3.5"
          >
            <div className="home-barra-ciclo" key={faseAtual.id} />

            <div className="flex items-start gap-3">
              <div
                className={
                  faseAtual.tom === "sucesso"
                    ? "flex size-9 shrink-0 items-center justify-center rounded-lg border border-success/30 bg-success-muted text-success sm:size-10"
                    : faseAtual.tom === "atencao"
                      ? "flex size-9 shrink-0 items-center justify-center rounded-lg border border-attention/30 bg-attention-muted text-attention sm:size-10"
                      : "flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary sm:size-10"
                }
              >
                <IconeAtual className="home-icone-vivo size-4 sm:size-5" />
              </div>

              <div
                key={`conteudo-${faseAtual.id}`}
                className="home-troca-estagio min-w-0 flex-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-semibold tracking-tight text-primary sm:text-xs">
                    {faseAtual.etiqueta}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                    <SparklesIcon className="size-3 text-primary" />
                    {indiceAtivo + 1}/3
                  </span>
                </div>
                <p className="mt-0.5 truncate font-display text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                  {faseAtual.titulo}
                </p>
                <p className="truncate text-[11px] text-muted-foreground sm:text-xs">
                  {faseAtual.detalhe}
                </p>
              </div>
            </div>

            {/* Indicadores de estágio sincronizados */}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {fasesControle.map((fase, indice) => {
                const ativo = indice === indiceAtivo;
                return (
                  <span
                    key={fase.id}
                    className={
                      ativo
                        ? "h-1 rounded-full bg-primary transition-all duration-300"
                        : "h-1 rounded-full bg-border transition-all duration-300"
                    }
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
