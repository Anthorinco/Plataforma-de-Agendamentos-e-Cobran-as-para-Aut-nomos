"use client";

import {
  AlertTriangleIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  CheckIcon,
  CircleUserRoundIcon,
  HouseIcon,
  RotateCcwIcon,
  ScissorsIcon,
  UsersRoundIcon,
  XIcon,
} from "lucide-react";
import { useState } from "react";

import { formatarDinheiro } from "@/compartilhado/formatacao";
import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";

type DecisaoDemonstracao = "pendente" | "confirmada" | "recusada";

type AtendimentoDemo = Readonly<{
  id: string;
  hora: string;
  dia: string;
  cliente: string;
  servico: string;
}>;

const atendimentosIniciais: readonly AtendimentoDemo[] = [
  {
    id: "atendimento-lucas",
    hora: "14:00",
    dia: "seg., 5 de out.",
    cliente: "Lucas Ferreira",
    servico: "Corte degradê e barba",
  },
  {
    id: "atendimento-camila",
    hora: "15:30",
    dia: "qui., 8 de out.",
    cliente: "Camila Rocha",
    servico: "Corte e escova",
  },
];

const abasDecorativas = [
  { rotulo: "Início", Icone: HouseIcon, ativo: true },
  { rotulo: "Agenda", Icone: CalendarDaysIcon, ativo: false },
  { rotulo: "Serviços", Icone: ScissorsIcon, ativo: false },
  { rotulo: "Equipe", Icone: UsersRoundIcon, ativo: false },
  { rotulo: "Clientes", Icone: CircleUserRoundIcon, ativo: false },
] as const;

export function PreviaPainelMobile() {
  const [decisao, setDecisao] = useState<DecisaoDemonstracao>("pendente");

  const atendimentosVisiveis: readonly AtendimentoDemo[] =
    decisao === "confirmada"
      ? [
          ...atendimentosIniciais,
          {
            id: "atendimento-rafael",
            hora: "15:00",
            dia: "ter., 6 de out.",
            cliente: "Rafael Nunes",
            servico: "Corte e barba completa",
          },
        ]
      : atendimentosIniciais;

  return (
    <div
      role="region"
      aria-label="Prévia interativa do painel móvel com dados fictícios: experimente confirmar ou recusar um pedido"
      className="home-painel-mobile-vivo overflow-hidden border-y bg-background text-foreground shadow-popover sm:hidden"
    >
      {/* Barra discreta de janela, sem duplicar o cabeçalho do site */}
      <div className="flex items-center justify-between gap-2 border-b bg-muted/45 px-4 py-2.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="flex shrink-0 gap-1.5">
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-primary/60" />
          </span>
          <span className="truncate font-medium text-muted-foreground">
            Painel · Studio Marina Costa
          </span>
        </div>

        {decisao === "pendente" ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-attention/30 bg-attention-muted px-2.5 py-0.5 text-[11px] font-semibold text-attention">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="home-pulso-anel absolute inline-flex h-full w-full rounded-full bg-attention opacity-75" />
              <span className="relative inline-flex size-1.5 rounded-full bg-attention" />
            </span>
            1 aguardando decisão
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-success/30 bg-success-muted px-2.5 py-0.5 text-[11px] font-semibold text-success">
            <CheckCircle2Icon className="size-3" aria-hidden="true" />
            Tudo conferido
          </span>
        )}
      </div>

      <div className="bg-muted/20 px-4 py-5">
        <div className="mb-5">
          <h3 className="font-display text-xl font-bold tracking-tight">
            Olá, Studio Marina Costa
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Resolva reservas pendentes e acompanhe os atendimentos da semana.
          </p>
        </div>

        {decisao === "pendente" ? (
          <Card className="home-pendente-destaque mb-5 gap-0 overflow-hidden border-l-4 border-l-attention py-0 shadow-none">
            <CardHeader className="bg-attention-muted px-4 py-3.5">
              <p className="flex items-start gap-2 font-display text-sm font-semibold">
                <AlertTriangleIcon
                  className="mt-0.5 size-4 shrink-0 text-attention"
                  aria-hidden="true"
                />
                <span>Reservas aguardando sua confirmação (1)</span>
              </p>
              <CardDescription className="text-xs">
                Confira o Pix no seu banco e decida antes de confirmar.
              </CardDescription>
            </CardHeader>
            <CardContent className="border-t px-4 py-4">
              <div className="space-y-1">
                <p className="font-semibold">Rafael Nunes</p>
                <p className="text-sm font-medium">Terça, 6 de out. · 15:00</p>
                <p className="text-sm text-muted-foreground">
                  Corte e barba completa · {formatarDinheiro(6000)}
                </p>
              </div>
              <div className="mt-3.5 flex gap-2">
                <Button
                  type="button"
                  className="min-h-11 flex-1"
                  onClick={() => setDecisao("confirmada")}
                >
                  <CheckIcon aria-hidden="true" />
                  Confirmar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 flex-1 text-destructive hover:text-destructive"
                  onClick={() => setDecisao("recusada")}
                >
                  <XIcon aria-hidden="true" />
                  Recusar
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3.5 py-3 text-xs">
            <span
              className={
                decisao === "confirmada"
                  ? "font-semibold text-success"
                  : "font-medium text-muted-foreground"
              }
            >
              {decisao === "confirmada"
                ? "Reserva confirmada (prévia interativa)"
                : "Pedido recusado — horário continua livre"}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 px-2.5 text-xs"
              onClick={() => setDecisao("pendente")}
            >
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
              Restaurar prévia
            </Button>
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="border-b px-4 py-3.5">
            <CardTitle className="font-display text-base">
              Próximos atendimentos
            </CardTitle>
            <CardDescription className="text-xs">
              Horário local, serviço e situação de cada reserva.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <ul className="divide-y px-3">
              {atendimentosVisiveis.map((atendimento) => (
                <li
                  key={atendimento.id}
                  className="grid grid-cols-[5.25rem_minmax(0,1fr)] gap-3 py-3.5"
                >
                  <div className="flex flex-col border-r pr-2.5">
                    <span className="font-display text-lg font-semibold leading-none tabular-nums">
                      {atendimento.hora}
                    </span>
                    <span className="mt-1 text-[11px] text-muted-foreground">
                      {atendimento.dia}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <p className="font-semibold">{atendimento.cliente}</p>
                    <p className="text-xs text-muted-foreground">
                      {atendimento.servico}
                    </p>
                    <Badge
                      variant="outline"
                      className="w-fit rounded-md border-success/30 bg-success-muted text-[11px] font-medium text-success"
                    >
                      <CheckCircle2Icon aria-hidden="true" />
                      Confirmada
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Barra inferior puramente ilustrativa, sem links e sem corte horizontal */}
      <div
        aria-hidden="true"
        className="grid grid-cols-5 border-t bg-background/95 px-1 py-2 text-center"
      >
        {abasDecorativas.map(({ rotulo, Icone, ativo }) => (
          <span
            key={rotulo}
            className={
              ativo
                ? "flex flex-col items-center gap-1 rounded-md bg-primary/10 px-1 py-1.5 text-[11px] font-semibold text-primary"
                : "flex flex-col items-center gap-1 px-1 py-1.5 text-[11px] font-medium text-muted-foreground"
            }
          >
            <Icone className="size-4" />
            {rotulo}
          </span>
        ))}
      </div>
    </div>
  );
}
