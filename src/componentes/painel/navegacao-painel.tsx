"use client";

import { Show, UserButton } from "@clerk/nextjs";
import {
  BlocksIcon,
  CalendarDaysIcon,
  CircleUserRoundIcon,
  CreditCardIcon,
  HouseIcon,
  ScissorsIcon,
  SmartphoneIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { combinarClasses } from "@/compartilhado/utils";
import { BotaoTema } from "@/componentes/botao-tema";
import { Marca } from "@/componentes/marca";

const itens = [
  { href: "/painel", rotulo: "Início", Icone: HouseIcon, exato: true },
  { href: "/painel/agenda", rotulo: "Agenda", Icone: CalendarDaysIcon },
  { href: "/painel/servicos", rotulo: "Serviços", Icone: ScissorsIcon },
  { href: "/painel/clientes", rotulo: "Clientes", Icone: UsersIcon },
  { href: "/painel/perfil", rotulo: "Perfil", Icone: CircleUserRoundIcon },
  { href: "/painel/assinatura", rotulo: "Plano", Icone: CreditCardIcon },
] as const;

function LinkNavegacao({ item, caminho, compacto = false }: Readonly<{
  item: (typeof itens)[number];
  caminho: string;
  compacto?: boolean;
}>) {
  const ativo = "exato" in item && item.exato ? caminho === item.href : caminho.startsWith(item.href);
  return (
    <Link href={item.href} aria-current={ativo ? "page" : undefined} className={combinarClasses(
      "flex items-center gap-3 rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring",
      compacto ? "min-w-14 flex-1 flex-col gap-1 px-1 py-2 text-[11px]" : "px-3 py-2.5",
      ativo ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
    )}>
      <item.Icone className="size-4" aria-hidden="true" />
      {item.rotulo}
    </Link>
  );
}

export function NavegacaoPainel() {
  const caminho = usePathname();
  const integracoesAtiva = caminho.startsWith("/painel/integracoes");
  const instalarAtiva = caminho.startsWith("/painel/instalar");

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r bg-card px-4 py-5 lg:flex lg:flex-col">
        <Marca />
        <nav className="mt-8 grid gap-1" aria-label="Painel">
          {itens.map((item) => <LinkNavegacao key={item.href} item={item} caminho={caminho} />)}
        </nav>
        <div className="mt-4 border-t pt-4 grid gap-1">
          <Link
            href="/painel/instalar"
            aria-current={instalarAtiva ? "page" : undefined}
            className={combinarClasses(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              instalarAtiva
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <SmartphoneIcon className="size-4" aria-hidden="true" />
            Instalar no celular
          </Link>
          <Link
            href="/painel/integracoes"
            aria-current={integracoesAtiva ? "page" : undefined}
            className={combinarClasses(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              integracoesAtiva
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <BlocksIcon className="size-4" aria-hidden="true" />
            Integrações opcionais
          </Link>
        </div>
        <div className="mt-auto flex items-center justify-between border-t pt-4">
          <Show when="signed-in"><UserButton showName /></Show>
          <BotaoTema />
        </div>
      </aside>
      <header className="sticky top-0 z-20 flex h-15 items-center justify-between border-b bg-background/95 px-4 backdrop-blur lg:hidden">
        <Marca />
        <div className="flex items-center gap-2"><BotaoTema /><Show when="signed-in"><UserButton /></Show></div>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-40 flex overflow-x-auto border-t bg-background/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Painel móvel">
        {itens.map((item) => <LinkNavegacao key={item.href} item={item} caminho={caminho} compacto />)}
      </nav>
    </>
  );
}
