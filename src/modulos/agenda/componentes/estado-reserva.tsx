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

export const configuracaoEstadoReserva: Readonly<Record<EstadoReserva, ConfiguracaoEstado>> = {
  AGUARDANDO_PAGAMENTO: {
    rotulo: "Aguardando pagamento",
    tituloCliente: "Informe o pagamento para manter o horário",
    descricaoCliente: "O horário fica reservado temporariamente enquanto você segue as instruções do profissional.",
    Icone: CircleDollarSignIcon,
    classe: "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200",
    borda: "border-l-amber-500",
  },
  AGUARDANDO_CONFIRMACAO: {
    rotulo: "Aguardando confirmação",
    tituloCliente: "O profissional recebeu sua solicitação",
    descricaoCliente: "Aguarde a confirmação antes de considerar o horário garantido.",
    Icone: Clock3Icon,
    classe: "border-blue-500/35 bg-blue-500/10 text-blue-800 dark:text-blue-200",
    borda: "border-l-blue-500",
  },
  CONFIRMADA: {
    rotulo: "Confirmada",
    tituloCliente: "Sua reserva está confirmada",
    descricaoCliente: "Confira o horário e os detalhes do atendimento abaixo.",
    Icone: CircleCheckBigIcon,
    classe: "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200",
    borda: "border-l-emerald-500",
  },
  ALTERACAO_SOLICITADA: {
    rotulo: "Alteração solicitada",
    tituloCliente: "Sua solicitação está em análise",
    descricaoCliente: "O profissional precisa aprovar ou recusar a alteração antes que ela tenha efeito.",
    Icone: RefreshCwIcon,
    classe: "border-violet-500/35 bg-violet-500/10 text-violet-800 dark:text-violet-200",
    borda: "border-l-violet-500",
  },
  RECUSADA: {
    rotulo: "Recusada",
    tituloCliente: "A reserva não foi aceita",
    descricaoCliente: "Você pode voltar ao perfil e escolher outro horário disponível.",
    Icone: BanIcon,
    classe: "border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200",
    borda: "border-l-rose-500",
  },
  CANCELADA: {
    rotulo: "Cancelada",
    tituloCliente: "A reserva foi cancelada",
    descricaoCliente: "Este horário não está mais reservado para você.",
    Icone: CalendarX2Icon,
    classe: "border-slate-500/35 bg-slate-500/10 text-slate-700 dark:text-slate-200",
    borda: "border-l-slate-500",
  },
  EXPIRADA: {
    rotulo: "Expirada",
    tituloCliente: "O prazo para informar o pagamento terminou",
    descricaoCliente: "O horário foi liberado e pode ser escolhido novamente se ainda estiver disponível.",
    Icone: TimerOffIcon,
    classe: "border-orange-500/35 bg-orange-500/10 text-orange-800 dark:text-orange-200",
    borda: "border-l-orange-500",
  },
  CONCLUIDA: {
    rotulo: "Concluída",
    tituloCliente: "Atendimento concluído",
    descricaoCliente: "Obrigado por usar a plataforma para organizar sua reserva.",
    Icone: BadgeCheckIcon,
    classe: "border-teal-500/35 bg-teal-500/10 text-teal-800 dark:text-teal-200",
    borda: "border-l-teal-500",
  },
  NAO_COMPARECEU: {
    rotulo: "Não compareceu",
    tituloCliente: "Ausência registrada",
    descricaoCliente: "Se precisar esclarecer o registro, converse diretamente com o profissional.",
    Icone: UserXIcon,
    classe: "border-red-500/35 bg-red-500/10 text-red-800 dark:text-red-200",
    borda: "border-l-red-500",
  },
};

export function BadgeEstadoReserva({ estado }: Readonly<{ estado: EstadoReserva }>) {
  const configuracao = configuracaoEstadoReserva[estado];
  const Icone = configuracao.Icone;

  return (
    <Badge variant="outline" className={combinarClasses("rounded-md", configuracao.classe)}>
      <Icone aria-hidden="true" />
      {configuracao.rotulo}
    </Badge>
  );
}
