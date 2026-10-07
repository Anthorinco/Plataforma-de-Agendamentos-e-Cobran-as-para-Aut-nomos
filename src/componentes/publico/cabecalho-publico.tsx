"use client";

import { Show, UserButton } from "@clerk/nextjs";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

import { BotaoTema } from "@/componentes/tema/botao-tema";
import { Marca } from "@/componentes/marca";
import { Button } from "@/componentes/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/componentes/ui/sheet";

const links = [
  { href: "/#jornada", rotulo: "Como funciona" },
  { href: "/#precos", rotulo: "Plano e preço" },
  { href: "/profissionais", rotulo: "Barbearias e salões" },
] as const;

const subsVazia = () => () => {};

export function CabecalhoPublico() {
  const montado = useSyncExternalStore(
    subsVazia,
    () => true,
    () => false,
  );

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-16 max-w-7xl 2xl:max-w-[1536px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Marca />

        <nav
          className="hidden items-center gap-1 lg:flex"
          aria-label="Principal"
        >
          {links.map((link) => (
            <Button key={link.href} asChild variant="ghost">
              <Link href={link.href}>{link.rotulo}</Link>
            </Button>
          ))}
          <BotaoTema />
          <Show when="signed-out">
            <Button asChild variant="ghost">
              <Link href="/entrar">Entrar</Link>
            </Button>
            <Button asChild>
              <Link href="/cadastro">Criar meu perfil grátis</Link>
            </Button>
          </Show>
          <Show when="signed-in">
            <Button asChild>
              <Link href="/painel">Abrir painel</Link>
            </Button>
            <div
              className="flex size-7 items-center justify-center"
              suppressHydrationWarning
            >
              {montado ? (
                <UserButton />
              ) : (
                <div
                  className="size-7 rounded-full bg-muted/60"
                  aria-hidden="true"
                />
              )}
            </div>
          </Show>
        </nav>

        <div className="flex items-center gap-1 lg:hidden">
          <BotaoTema />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Abrir menu">
                <MenuIcon aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent className="w-[min(22rem,88vw)]">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <nav className="grid gap-1 px-4" aria-label="Menu móvel">
                {links.map((link) => (
                  <SheetClose asChild key={link.href}>
                    <Button asChild variant="ghost" className="min-h-11 justify-start">
                      <Link href={link.href}>{link.rotulo}</Link>
                    </Button>
                  </SheetClose>
                ))}
                <Show when="signed-out">
                  <SheetClose asChild>
                    <Button asChild variant="ghost" className="min-h-11 justify-start">
                      <Link href="/entrar">Entrar</Link>
                    </Button>
                  </SheetClose>
                  <SheetClose asChild>
                    <Button asChild className="mt-2 min-h-11">
                      <Link href="/cadastro">Criar meu perfil grátis</Link>
                    </Button>
                  </SheetClose>
                </Show>
                <Show when="signed-in">
                  <SheetClose asChild>
                    <Button asChild className="mt-2 min-h-11">
                      <Link href="/painel">Abrir painel</Link>
                    </Button>
                  </SheetClose>
                  <div className="mt-3 px-3" suppressHydrationWarning>
                    {montado ? (
                      <UserButton showName />
                    ) : (
                      <div
                        className="h-8 w-28 rounded bg-muted/60"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </Show>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
