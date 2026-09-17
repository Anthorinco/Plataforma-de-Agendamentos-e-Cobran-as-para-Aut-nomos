import {
  BanIcon,
  BadgeCheckIcon,
  CalendarX2Icon,
  CircleCheckBigIcon,
  CircleDollarSignIcon,
  Clock3Icon,
  RefreshCwIcon,
  TimerOffIcon,
  UserXIcon,
  type LucideIcon,
} from "lucide-react";

import { combinarClasses } from "@/compartilhado/utils";
import { Badge } from "@/componentes/ui/badge";
import type { EstadoReserva } from "@/modulos/agenda/contratos";

type ConfiguracaoEstado = Readonly<{
  rotulo: string;
  tituloCliente: string;
  descricaoCliente: string;
  Icone: LucideIcon;
  classe: string;
  borda: string;
}>;

export const configuracaoEstadoReserva: Readonly<
  Record<EstadoReserva, ConfiguracaoEstado>
> = {
  AGUARDANDO_PAGAMENTO: {
    rotulo: "Aguardando pagamento",
    tituloCliente: "Informe o pagamento para manter o horário",
    descricaoCliente:
      "O horário fica reservado temporariamente enquanto você segue as instruções do profissional.",
    Icone: CircleDollarSignIcon,
    classe: "border-attention/30 bg-attention-muted text-attention font-medium",
    borda: "border-l-attention",
  },
  AGUARDANDO_CONFIRMACAO: {
    rotulo: "Aguardando confirmação",
    tituloCliente: "O profissional recebeu sua solicitação",
    descricaoCliente:
      "Aguarde a confirmação antes de considerar o horário garantido.",
    Icone: Clock3Icon,
    classe: "border-attention/30 bg-attention-muted text-attention font-medium",
    borda: "border-l-attention",
  },
  CONFIRMADA: {
    rotulo: "Confirmada",
    tituloCliente: "Sua reserva está confirmada",
    descricaoCliente: "Confira o horário e os detalhes do atendimento abaixo.",
    Icone: CircleCheckBigIcon,
    classe: "border-success/30 bg-success-muted text-success font-medium",
    borda: "border-l-success",
  },
  ALTERACAO_SOLICITADA: {
    rotulo: "Alteração solicitada",
    tituloCliente: "Sua solicitação está em análise",
    descricaoCliente:
      "O profissional precisa aprovar ou recusar a alteração antes que ela tenha efeito.",
    Icone: RefreshCwIcon,
    classe: "border-attention/30 bg-attention-muted text-attention font-medium",
    borda: "border-l-attention",
  },
  RECUSADA: {
    rotulo: "Recusada",
    tituloCliente: "A reserva não foi aceita",
    descricaoCliente:
      "Você pode voltar ao perfil e escolher outro horário disponível.",
    Icone: BanIcon,
    classe: "border-destructive/30 bg-destructive-muted text-destructive font-medium",
    borda: "border-l-destructive",
  },
  CANCELADA: {
    rotulo: "Cancelada",
    tituloCliente: "A reserva foi cancelada",
    descricaoCliente: "Este horário não está mais reservado para você.",
    Icone: CalendarX2Icon,
    classe: "border-border bg-muted/60 text-muted-foreground font-medium",
    borda: "border-l-border",
  },
  EXPIRADA: {
    rotulo: "Expirada",
    tituloCliente: "O prazo para informar o pagamento terminou",
    descricaoCliente:
      "O horário foi liberado e pode ser escolhido novamente se ainda estiver disponível.",
    Icone: TimerOffIcon,
    classe: "border-border bg-muted/60 text-muted-foreground font-medium",
    borda: "border-l-border",
  },
  CONCLUIDA: {
    rotulo: "Concluída",
    tituloCliente: "Atendimento concluído",
    descricaoCliente:
      "Obrigado por usar a plataforma para organizar sua reserva.",
    Icone: BadgeCheckIcon,
    classe: "border-success/30 bg-success-muted text-success font-medium",
    borda: "border-l-success",
  },
  NAO_COMPARECEU: {
    rotulo: "Não compareceu",
    tituloCliente: "Ausência registrada",
    descricaoCliente:
      "Se precisar esclarecer o registro, converse diretamente com o profissional.",
    Icone: UserXIcon,
    classe: "border-border bg-muted/60 text-muted-foreground font-medium",
    borda: "border-l-border",
  },
};

export function BadgeEstadoReserva({
  estado,
}: Readonly<{ estado: EstadoReserva }>) {
  const configuracao = configuracaoEstadoReserva[estado];
  const Icone = configuracao.Icone;

  return (
    <Badge
      variant="outline"
      className={combinarClasses(
        "max-w-full whitespace-normal rounded-md text-left",
        configuracao.classe,
      )}
    >
      <Icone aria-hidden="true" />
      {configuracao.rotulo}
    </Badge>
  );
}
