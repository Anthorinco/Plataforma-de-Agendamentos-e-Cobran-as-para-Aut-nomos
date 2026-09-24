import Image from "next/image";
import {
  CalendarDaysIcon,
  CircleUserRoundIcon,
  CreditCardIcon,
  HouseIcon,
  ScissorsIcon,
} from "lucide-react";

const navegacao = [
  { rotulo: "Início", Icone: HouseIcon },
  { rotulo: "Agenda", Icone: CalendarDaysIcon },
  { rotulo: "Serviços", Icone: ScissorsIcon },
  { rotulo: "Perfil", Icone: CircleUserRoundIcon },
  { rotulo: "Plano", Icone: CreditCardIcon },
] as const;

export function PreviaPainelMobile() {
  return (
    <div
      role="img"
      aria-label="Prévia ilustrativa da versão móvel do painel, com uma reserva aguardando confirmação e dois próximos atendimentos"
      className="border-y bg-background text-foreground sm:hidden"
    >
      <div aria-hidden="true">
        <div className="flex h-12 items-center justify-between border-b bg-card px-4">
          <div className="flex items-center gap-2">
            <Image
              src="/logo-light-v2.png"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="mix-blend-multiply dark:hidden"
            />
            <Image
              src="/logo-dark-v2.png"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="hidden mix-blend-screen dark:block"
            />
            <span className="font-display text-sm font-bold">agendaJá</span>
          </div>
          <span className="text-xs text-muted-foreground">Início</span>
        </div>

        <div className="space-y-3 p-4">
          <div>
            <p className="font-display text-xl font-semibold leading-tight">
              Olá, Studio Marina Costa
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Resolva reservas pendentes e acompanhe os atendimentos da semana.
            </p>
          </div>

          <div className="overflow-hidden rounded-lg border border-l-4 border-l-attention bg-card">
            <div className="bg-attention-muted px-3 py-2.5">
              <p className="text-sm font-semibold leading-snug">
                Reservas aguardando sua confirmação (1)
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Pendências das datas futuras.
              </p>
            </div>
            <div className="border-t px-3 py-3">
              <p className="text-sm font-semibold">Rafael Nunes</p>
              <p className="mt-0.5 text-xs">21 de set. de 2026, 10:00</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Consultoria individual · R$ 180,00
              </p>
              <div className="mt-3 flex gap-2 text-xs font-semibold">
                <span className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground">
                  Confirmar
                </span>
                <span className="rounded-md border px-3 py-1.5 text-destructive">
                  Recusar
                </span>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border bg-card">
            <div className="border-b px-3 py-2.5">
              <p className="text-sm font-semibold">Próximos atendimentos</p>
              <p className="text-xs text-muted-foreground">Seu resumo da semana.</p>
            </div>
            <div className="divide-y px-3">
              <div className="py-2.5">
                <p className="text-sm font-semibold">Marina Costa</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  21 de set., 14:00 · Design de sobrancelhas
                </p>
                <p className="mt-1 text-xs font-medium text-success">Confirmada</p>
              </div>
              <div className="py-2.5">
                <p className="text-sm font-semibold">Camila Rocha</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  24 de set., 15:30 · Sessão de acompanhamento
                </p>
                <p className="mt-1 text-xs font-medium text-success">Confirmada</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-5 border-t bg-card px-1">
          {navegacao.map(({ rotulo, Icone }, indice) => (
            <div
              key={rotulo}
              className={`flex min-h-12 flex-col items-center justify-center gap-0.5 text-[10px] ${indice === 0 ? "font-semibold text-primary" : "text-muted-foreground"}`}
            >
              <Icone className="size-3.5" />
              {rotulo}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
