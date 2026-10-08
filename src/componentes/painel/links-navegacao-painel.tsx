import {
  CalendarDaysIcon,
  CircleUserRoundIcon,
  CreditCardIcon,
  HouseIcon,
  ScissorsIcon,
  UsersRoundIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";

import { combinarClasses } from "@/compartilhado/utils";

const itens = [
  { href: "/painel", rotulo: "Início", Icone: HouseIcon, exato: true },
  { href: "/painel/agenda", rotulo: "Agenda", Icone: CalendarDaysIcon },
  { href: "/painel/servicos", rotulo: "Serviços", Icone: ScissorsIcon },
  { href: "/painel/equipe", rotulo: "Equipe", Icone: UsersRoundIcon },
  { href: "/painel/clientes", rotulo: "Clientes", Icone: UsersIcon },
  { href: "/painel/perfil", rotulo: "Perfil", Icone: CircleUserRoundIcon },
  { href: "/painel/assinatura", rotulo: "Plano", Icone: CreditCardIcon },
] as const;

export function LinksNavegacaoPainel({
  caminho,
  compacto = false,
  prefetch,
}: Readonly<{ caminho: string; compacto?: boolean; prefetch?: boolean }>) {
  return itens.map((item) => {
    const ativo = "exato" in item && item.exato
      ? caminho === item.href
      : caminho.startsWith(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        prefetch={prefetch}
        aria-current={ativo ? "page" : undefined}
        className={combinarClasses(
          "flex min-h-11 items-center gap-3 rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          compacto
            ? "min-w-14 flex-1 flex-col gap-1 px-1 py-2 text-[11px]"
            : "px-3 py-2.5",
          ativo
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
        )}
      >
        <item.Icone className="size-4" aria-hidden="true" />
        {item.rotulo}
      </Link>
    );
  });
}
